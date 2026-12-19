"use client";
import { Check, Copy, Globe, Power } from "lucide-react";
import { useEffect, useRef, useState, useTransition } from "react";
import { controlTunnel, tunnelStatus, type TunnelReply } from "@/app/(app)/cai-dat/tunnel-actions";
import type { Key } from "@/lib/i18n";
import type { TunnelStatus, TunnelView } from "@/lib/tunnel";
import { useI18n } from "./I18nProvider";

const statusText: Record<TunnelStatus, [Key, string]> = {
  off: ["Đang tắt", "badge-mute"],
  downloading: ["Đang tải cloudflared (chỉ lần đầu)…", "badge-warn"],
  starting: ["Đang mở đường hầm…", "badge-warn"],
  verifying: ["Đang chờ địa chỉ mở được từ internet (tối đa vài phút)…", "badge-warn"],
  connected: ["Đang mở ra internet", "badge-good"],
  error: ["Lỗi", "badge-bad"],
};

/** Đưa app ra internet bằng Cloudflare Tunnel */
export default function TunnelCard({ initial, onServer }: { initial: TunnelView; onServer: boolean }) {
  const { t, tr } = useI18n();
  const [view, setView] = useState(initial);
  const [mode, setMode] = useState(initial.mode);
  const [auto, setAuto] = useState(initial.auto);
  const [token, setToken] = useState("");
  const [publicUrl, setPublicUrl] = useState(initial.publicUrl);
  const [error, setError] = useState("");
  const [copied, setCopied] = useState(false);
  const [pending, start] = useTransition();
  const changes = useRef(0);
  const running = view.status !== "off";
  const settled = view.status === "off" || view.status === "connected";

  // Theo dõi nhanh lúc đang mở, chậm lại khi đã ổn định
  useEffect(() => {
    const timer = setInterval(() => {
      const before = changes.current;
      // Bỏ qua trạng thái cũ về muộn, sau khi đã bấm bật hoặc tắt
      tunnelStatus().then((r) => { if (before === changes.current) setView(r.view); }).catch(() => {});
    }, settled ? 20_000 : 3_000);
    return () => clearInterval(timer);
  }, [settled]);

  const apply = (on: boolean) =>
    start(async () => {
      changes.current++;
      const reply: TunnelReply = await controlTunnel({ on, mode, auto, token, publicUrl });
      changes.current++;
      setView(reply.view);
      setError(reply.error ?? "");
      if (!reply.error) setToken("");
    });

  const [label, tone] = statusText[view.status];
  const problem = error || view.error;
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-3" role="status">
        <span className={`badge ${tone} whitespace-normal`}>{t(label)}</span>
        {view.url && (
          <>
            <a href={view.url} target="_blank" rel="noreferrer" className="link min-w-0 break-all">{view.url}</a>
            <button type="button" className="btn btn-sm" onClick={() => navigator.clipboard?.writeText(view.url).then(() => { setCopied(true); setTimeout(() => setCopied(false), 1500); })}>
              {copied ? <Check /> : <Copy />}{t(copied ? "Đã chép" : "Chép link")}
            </button>
          </>
        )}
      </div>
      {problem && <p role="alert" className="rounded-xl bg-bad-soft px-3.5 py-2.5 text-sm text-bad [overflow-wrap:anywhere]">{tr(problem)}</p>}

      {!onServer ? (
        <p className="text-sm text-muted">{t("Chỉ bật, tắt hoặc chỉnh được khi mở app ngay trên máy chủ, tại địa chỉ http://localhost:3000.")}</p>
      ) : (
        <>
          <div className="seg" role="group" aria-label={t("Loại địa chỉ")}>
            <button type="button" className="seg-item h-10" aria-pressed={mode === "quick"} disabled={running} onClick={() => setMode("quick")}>{t("Link tạm")}</button>
            <button type="button" className="seg-item h-10" aria-pressed={mode === "token"} disabled={running} onClick={() => setMode("token")}>{t("Tên miền riêng")}</button>
          </div>
          {mode === "quick" ? (
            <p className="max-w-prose text-sm text-muted">{t("Không cần tài khoản Cloudflare. Link đổi mỗi lần bật lại, nên hợp để dùng thử; dùng lâu dài thì nên chọn tên miền riêng.")}</p>
          ) : (
            <div className="grid gap-3 sm:grid-cols-2">
              <p className="max-w-prose text-sm text-muted sm:col-span-2">{t("Trên dash.cloudflare.com, vào Networking → Tunnels, tạo tunnel và chép dòng lệnh có token dán vào đây. Ở phần Routes, thêm Published application trỏ tên miền tới http://localhost:3000.")}</p>
              <div>
                <label className="label" htmlFor="tunnel-token">{t("Token của tunnel")}</label>
                <input id="tunnel-token" type="password" autoComplete="off" className="input" value={token} disabled={running} onChange={(e) => setToken(e.target.value)} placeholder={view.hasToken ? t("Đã lưu, để trống nếu không đổi") : ""} />
              </div>
              <div>
                <label className="label" htmlFor="tunnel-url">{t("Địa chỉ công khai")}</label>
                <input id="tunnel-url" className="input" inputMode="url" value={publicUrl} disabled={running} onChange={(e) => setPublicUrl(e.target.value)} placeholder="banhang.tencuaban.com" />
              </div>
            </div>
          )}
          <label className="flex items-center gap-2.5 text-sm">
            <input type="checkbox" className="size-5 accent-accent" checked={auto} disabled={running} onChange={(e) => setAuto(e.target.checked)} />
            {t("Tự bật khi mở app")}
          </label>
          {running ? (
            <button type="button" className="btn btn-danger" disabled={pending} onClick={() => apply(false)}><Power />{t("Tắt")}</button>
          ) : (
            <button type="button" className="btn btn-primary" disabled={pending} onClick={() => apply(true)}><Globe />{t("Mở ra internet")}</button>
          )}
        </>
      )}
    </div>
  );
}
