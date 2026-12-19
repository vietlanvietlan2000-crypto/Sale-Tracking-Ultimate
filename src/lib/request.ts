import "server-only";
import { headers } from "next/headers";

/** Thông tin lượt truy cập. Đi qua Cloudflare Tunnel thì IP thật của khách nằm trong header cf-connecting-ip. */
export async function requestInfo() {
  const h = await headers();
  const cloudflareIp = h.get("cf-connecting-ip");
  const ip = cloudflareIp ?? h.get("x-forwarded-for")?.split(",")[0].trim() ?? "";
  const host = (h.get("host") ?? "").replace(/:\d+$/, "");
  return {
    ip,
    fromInternet: Boolean(cloudflareIp),
    /** Đang ngồi ngay tại máy chủ và mở http://localhost:3000 */
    onServer: !cloudflareIp && (host === "localhost" || host === "127.0.0.1" || host === "[::1]"),
    https: h.get("x-forwarded-proto")?.split(",")[0].trim() === "https",
  };
}
