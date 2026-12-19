import { NextResponse, type NextRequest } from "next/server";
import { SESSION_COOKIE, verifySession } from "@/lib/session";

export async function middleware(req: NextRequest) {
  // Qua Cloudflare Tunnel thì luôn dùng https
  if (req.headers.has("cf-connecting-ip") && req.headers.get("x-forwarded-proto") === "http") {
    const url = new URL(req.nextUrl.pathname + req.nextUrl.search, `https://${req.headers.get("host")}`);
    return NextResponse.redirect(url, 308);
  }
  const user = await verifySession(req.cookies.get(SESSION_COOKIE)?.value);
  const isLogin = req.nextUrl.pathname === "/login";
  if (!user && !isLogin) {
    const url = req.nextUrl.clone();
    url.pathname = "/login";
    url.search = "";
    return NextResponse.redirect(url);
  }
  // Trang /login tự chuyển về trang chủ nếu tài khoản còn hiệu lực (cần đọc database nên không làm ở đây)
  return NextResponse.next();
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|icon-.*\\.png|manifest.webmanifest).*)"],
};
