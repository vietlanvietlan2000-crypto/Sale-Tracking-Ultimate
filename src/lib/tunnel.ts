import { spawn, type ChildProcess } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import path from "node:path";

/*
 * Đưa app ra internet bằng Cloudflare Tunnel, cùng cách với AI Bench: app tự mở và đóng cloudflared.
 * - quick: link tạm *.trycloudflare.com, không cần tài khoản, đổi mỗi lần bật lại.
 * - token: tên miền riêng, dùng token của tunnel tạo trên dash.cloudflare.com.
 * Cấu hình nằm ở tunnel.json trên máy chủ, không lên GitHub và không lưu vào database.
 */
export type TunnelMode = "quick" | "token";
export type TunnelStatus = "off" | "downloading" | "starting" | "verifying" | "connected" | "error";
export type TunnelView = { mode: TunnelMode; auto: boolean; hasToken: boolean; publicUrl: string; status: TunnelStatus; url: string; error: string };

type Config = { mode: TunnelMode; auto: boolean; token: string; publicUrl: string };
type State = { child: ChildProcess | null; run: number; status: TunnelStatus; url: string; error: string; retry?: NodeJS.Timeout };

const CONFIG_FILE = path.join(process.cwd(), "tunnel.json");
const TOOLS_DIR = path.join(process.cwd(), "tools");
const EXE = process.platform === "win32" ? "cloudflared.exe" : "cloudflared";
const ASSET = "cloudflared-windows-amd64.exe";

// Dùng chung một trạng thái cho mọi phần của app trong cùng tiến trình
const holder = globalThis as unknown as { stTunnel?: State };
const state: State = (holder.stTunnel ??= { child: null, run: 0, status: "off", url: "", error: "" });

function readConfig(): Config {
  const empty: Config = { mode: "quick", auto: false, token: "", publicUrl: "" };
  try {
    return { ...empty, ...JSON.parse(readFileSync(CONFIG_FILE, "utf8")) };
  } catch {
    return empty;
  }
}

function writeConfig(config: Config) {
  const tmp = CONFIG_FILE + ".tmp";
  writeFileSync(tmp, JSON.stringify(config, null, 2), { mode: 0o600 });
  renameSync(tmp, CONFIG_FILE);
}

export function tunnelView(): TunnelView {
  const c = readConfig();
  return { mode: c.mode, auto: c.auto, hasToken: Boolean(c.token), publicUrl: c.publicUrl, status: state.status, url: state.status === "connected" ? state.url : "", error: state.error };
}

/** Lưu cấu hình. Ô token nhận cả nguyên dòng lệnh "cloudflared … --token …" mà Cloudflare đưa; để trống thì giữ token cũ. */
export function saveTunnelConfig(input: { mode: TunnelMode; auto: boolean; token: string; publicUrl: string }): string | null {
  const old = readConfig();
  let token = old.token;
  if (input.token) {
    const found = input.token.match(/eyJ[A-Za-z0-9+/_=-]{40,}/);
    if (!found) return "Token không đúng. Hãy chép lại nguyên dòng lệnh Cloudflare đưa.";
    token = found[0];
  }
  let publicUrl = "";
  if (input.publicUrl) {
    try {
      const u = new URL(/^https?:\/\//i.test(input.publicUrl) ? input.publicUrl : `https://${input.publicUrl}`);
      if (!u.hostname.includes(".")) throw new Error();
      publicUrl = `https://${u.host}`;
    } catch {
      return "Địa chỉ công khai không đúng, ví dụ: banhang.tencuaban.com";
    }
  }
  writeConfig({ mode: input.mode, auto: input.auto, token, publicUrl });
  return null;
}

function findCloudflared(): string | null {
  const dirs = [TOOLS_DIR, ...(process.env.PATH ?? "").split(path.delimiter)].filter(Boolean);
  return dirs.map((d) => path.join(d, EXE)).find((f) => existsSync(f)) ?? null;
}

/** Tải cloudflared chính thức từ GitHub của Cloudflare và so mã SHA-256 trước khi dùng */
async function downloadCloudflared(): Promise<string> {
  if (process.platform !== "win32") throw new Error("Hãy cài cloudflared trên máy chủ rồi thử lại.");
  const api = await fetch("https://api.github.com/repos/cloudflare/cloudflared/releases/latest", { cache: "no-store", headers: { Accept: "application/vnd.github+json" }, signal: AbortSignal.timeout(20_000) });
  const release = (await api.json()) as { body?: string; assets?: { name: string; digest?: string; browser_download_url: string }[] };
  const asset = release.assets?.find((a) => a.name === ASSET);
  const want = asset?.digest?.replace(/^sha256:/, "") ?? release.body?.match(new RegExp(`${ASSET}:\\s*([0-9a-f]{64})`))?.[1];
  if (!asset || !want) throw new Error("Không tải được cloudflared từ GitHub.");
  const file = await fetch(asset.browser_download_url, { cache: "no-store", signal: AbortSignal.timeout(300_000) });
  const data = Buffer.from(await file.arrayBuffer());
  if (createHash("sha256").update(data).digest("hex") !== want) throw new Error("File cloudflared tải về không khớp mã kiểm tra, đã bỏ.");
  mkdirSync(TOOLS_DIR, { recursive: true });
  const target = path.join(TOOLS_DIR, EXE);
  writeFileSync(target + ".part", data);
  renameSync(target + ".part", target);
  return target;
}

export function startTunnel() {
  if (state.status !== "off" && state.status !== "error") return;
  clearTimeout(state.retry);
  const run = ++state.run;
  void open(run, 0);
}

export function stopTunnel() {
  state.run++; // các việc đang chờ của lần bật trước tự bỏ qua
  clearTimeout(state.retry);
  state.child?.kill();
  Object.assign(state, { child: null, status: "off", url: "", error: "" });
}

/** Mở tunnel khi app khởi động, nếu đã chọn "Tự bật khi mở app" */
export function bootTunnel() {
  if (readConfig().auto) startTunnel();
}

async function open(run: number, failures: number) {
  const config = readConfig();
  // Mất mạng hoặc cloudflared dừng giữa chừng: tự thử lại, giãn dần tới 1 phút
  const fail = (message: string) => {
    if (state.run !== run) return;
    Object.assign(state, { child: null, status: "error", url: "", error: message });
    state.retry = setTimeout(() => { if (state.run === run) void open(run, failures + 1); }, Math.min(60_000, 5_000 * 2 ** Math.min(failures, 4)));
    state.retry.unref();
  };

  if (config.mode === "token" && !config.token) {
    Object.assign(state, { status: "error", error: "Hãy dán token của Cloudflare Tunnel trước." });
    return;
  }
  let exe = findCloudflared();
  try {
    if (!exe) {
      state.status = "downloading";
      exe = await downloadCloudflared();
    }
  } catch (e) {
    return fail(e instanceof Error ? e.message : String(e));
  }
  if (state.run !== run) return;

  Object.assign(state, { status: "starting", url: config.mode === "token" ? config.publicUrl : "" });
  const env = { ...process.env };
  // Không đưa mật khẩu database và khóa phiên cho chương trình khác
  for (const k of ["DATABASE_URL", "DIRECT_URL", "AUTH_SECRET", "ADMIN_USERNAME", "ADMIN_PASSWORD", "SUPABASE_SECRET_KEY"]) delete env[k];
  const args = ["tunnel", "--no-autoupdate"];
  if (config.mode === "token") {
    args.push("run");
    env.TUNNEL_TOKEN = config.token; // qua biến môi trường để token không hiện trong danh sách tiến trình
  } else args.push("--url", `http://127.0.0.1:${process.env.PORT ?? 3000}`);

  const child = spawn(exe, args, { env, stdio: ["ignore", "pipe", "pipe"], windowsHide: true });
  state.child = child;
  let lastError = "";
  let wasConnected = false;
  let rest = "";
  const read = (chunk: Buffer) => {
    if (state.run !== run) return;
    const lines = (rest + chunk.toString("utf8")).split(/\r?\n/);
    rest = lines.pop() ?? "";
    for (const line of lines) {
      const link = line.match(/https:\/\/[a-z0-9-]+\.trycloudflare\.com/);
      if (link && config.mode === "quick" && !link[0].startsWith("https://api.")) state.url = link[0];
      if (line.includes("Registered tunnel connection") && state.status === "starting") {
        state.status = "verifying";
        state.error = "";
        void verify(run, child).then((ok) => { wasConnected ||= ok; });
      } else if (/\sERR\s/.test(line)) lastError = line.replace(/^.*?\sERR\s+/, "").slice(0, 300);
    }
  };
  child.stdout.on("data", read);
  child.stderr.on("data", read);
  // Cloudflare đôi khi không trả lời: đóng để mở lại thay vì chờ mãi
  const stuck = setTimeout(() => {
    if (state.child === child && state.status === "starting") child.kill();
  }, 45_000);
  stuck.unref();
  child.on("error", (e) => fail(e.message));
  child.on("exit", () => {
    clearTimeout(stuck);
    if (state.child !== child) return;
    if (wasConnected) failures = 0;
    fail(lastError || "Chưa nối được tới Cloudflare, app đang tự thử lại.");
  });
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/**
 * Link mới thường mất 10 giây – 2 phút mới mở được. Hỏi DNS qua HTTPS trước, vì hỏi sớm bằng DNS thường
 * thì Windows nhớ luôn kết quả "không có" thêm vài phút.
 */
async function verify(run: number, child: ChildProcess): Promise<boolean> {
  const alive = () => state.run === run && state.child === child;
  const deadline = Date.now() + 180_000;
  while (alive() && state.url && Date.now() < deadline) {
    try {
      const host = new URL(state.url).hostname;
      const dns = await fetch(`https://cloudflare-dns.com/dns-query?name=${host}&type=A`, { cache: "no-store", headers: { Accept: "application/dns-json" }, signal: AbortSignal.timeout(8_000) });
      const answer = (await dns.json()) as { Status: number; Answer?: unknown[] };
      if (answer.Status === 0 && answer.Answer?.length) {
        const page = await fetch(`${state.url}/login`, { cache: "no-store", signal: AbortSignal.timeout(10_000) });
        if (page.ok && (await page.text()).includes("Sale Tracking Ultimate")) break;
      }
    } catch {}
    await sleep(3_000);
  }
  if (!alive()) return false;
  if (state.url && Date.now() >= deadline) {
    state.error = "Đường hầm đã mở nhưng chưa vào được địa chỉ này từ internet. Kiểm tra lại địa chỉ và phần Routes trên Cloudflare.";
    if (readConfig().mode === "token") { state.status = "error"; return false; }
  }
  state.status = "connected";
  if (state.url) console.log(`\n  Từ internet:   ${state.url}\n`);
  return true;
}
