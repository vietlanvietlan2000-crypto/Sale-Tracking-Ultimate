import "server-only";
import { randomUUID } from "node:crypto";

/*
 * Ảnh sản phẩm và ảnh món hàng order lưu ở Supabase Storage, trong kho công khai "product-images" (app tự tạo khi tải ảnh đầu tiên).
 * Khóa bí mật chỉ dùng trên máy chủ; trình duyệt chỉ nhận link ảnh.
 */
const BUCKET = "product-images";
const MAX_BYTES = 2 * 1024 * 1024; // trình duyệt đã thu nhỏ ảnh, bình thường chỉ khoảng 100 KB

/** Địa chỉ dự án suy ra từ tên đăng nhập database (postgres.<mã dự án>), nên chỉ cần khai báo khóa */
function config() {
  const key = process.env.SUPABASE_SECRET_KEY?.trim();
  const ref = process.env.DATABASE_URL?.match(/\/\/postgres\.([a-z0-9]+):/)?.[1];
  const base = process.env.SUPABASE_URL?.trim().replace(/\/+$/, "") || (ref && `https://${ref}.supabase.co`);
  return key && base ? { key, api: `${base}/storage/v1` } : null;
}

/** Đã khai báo SUPABASE_SECRET_KEY thì mới hiện nút tải ảnh */
export const storageEnabled = () => config() !== null;

/** Nhận dạng theo nội dung file, không tin tên file hay loại do trình duyệt khai */
function imageType(b: Buffer) {
  if (b.subarray(0, 3).equals(Buffer.from([0xff, 0xd8, 0xff]))) return { mime: "image/jpeg", ext: "jpg" };
  if (b.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return { mime: "image/png", ext: "png" };
  if (b.toString("latin1", 0, 4) === "RIFF" && b.toString("latin1", 8, 12) === "WEBP") return { mime: "image/webp", ext: "webp" };
  return null;
}

async function call(method: string, path: string, body?: BodyInit, headers: Record<string, string> = {}) {
  const c = config();
  if (!c) throw new Error("Chưa bật lưu ảnh. Nhờ quản trị viên chạy lại cai-dat.bat và dán khóa Supabase.");
  let res: Response;
  try {
    res = await fetch(c.api + path, { method, body, headers: { apikey: c.key, ...headers }, cache: "no-store", signal: AbortSignal.timeout(30_000) });
  } catch {
    throw new Error("Không kết nối được tới kho ảnh. Kiểm tra mạng của máy chủ rồi thử lại.");
  }
  if (res.ok) return { ok: true as const };
  const error = (await res.json().catch(() => ({}))) as { code?: string; message?: string };
  return { ok: false as const, status: res.status, code: error.code ?? "", message: error.message ?? "" };
}

function explain(r: { status: number; code: string; message: string }) {
  // Khóa sai thì Supabase trả lời là thiếu header authorization
  if (r.status === 401 || r.status === 403 || /authorization|jwt|api key/i.test(r.message)) return new Error("Khóa Supabase không đúng hoặc đã bị thu hồi. Chạy lại cai-dat.bat để dán khóa mới.");
  console.error("Supabase Storage:", r.status, r.code, r.message);
  return new Error("Kho ảnh báo lỗi nên chưa lưu được ảnh. Thử lại sau, hoặc bỏ ảnh để lưu trước.");
}

/** Tải ảnh lên kho, trả về link công khai */
export async function uploadImage(file: File): Promise<string> {
  if (file.size > MAX_BYTES) throw new Error("Ảnh quá lớn (tối đa 2 MB).");
  const data = Buffer.from(await file.arrayBuffer());
  const type = imageType(data);
  if (!type) throw new Error("File này không phải ảnh JPG, PNG hoặc WebP.");
  const path = `${BUCKET}/${randomUUID()}.${type.ext}`;
  // Tên file không bao giờ dùng lại, nên cho trình duyệt nhớ ảnh cả năm để đỡ tốn lưu lượng
  const put = () => call("POST", `/object/${path}`, new Uint8Array(data), { "content-type": type.mime, "cache-control": "max-age=31536000" });
  let result = await put();
  if (!result.ok && (result.code === "NoSuchBucket" || /bucket not found/i.test(result.message))) {
    const bucket = await call("POST", "/bucket", JSON.stringify({ id: BUCKET, name: BUCKET, public: true, file_size_limit: MAX_BYTES, allowed_mime_types: ["image/jpeg", "image/png", "image/webp"] }), { "content-type": "application/json" });
    if (!bucket.ok && bucket.code !== "BucketAlreadyExists" && bucket.code !== "ResourceAlreadyExists") throw explain(bucket);
    result = await put();
  }
  if (!result.ok) throw explain(result);
  return `${config()!.api}/object/public/${path}`;
}

/** Xóa ảnh khỏi kho. Bỏ qua link ảnh từ trang khác; xóa không được thì chỉ ghi lại, không chặn việc lưu sản phẩm. */
export async function deleteImage(url: string) {
  const c = config();
  const prefix = c && `${c.api}/object/public/${BUCKET}/`;
  if (!prefix || !url.startsWith(prefix)) return;
  const name = url.slice(prefix.length);
  if (!/^[\w-]+\.(jpg|png|webp)$/.test(name)) return;
  try {
    const r = await call("DELETE", `/object/${BUCKET}/${name}`);
    if (!r.ok) console.error("Không xóa được ảnh cũ:", r.status, r.code, r.message);
  } catch (e) {
    console.error("Không xóa được ảnh cũ:", e);
  }
}
