import "server-only";
import { cache } from "react";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { prisma } from "./db";
import { requestInfo } from "./request";
import { SESSION_COOKIE, signSession, verifySession, type SessionUser } from "./session";

/** Đọc lại tài khoản từ database ở mỗi lượt truy cập, để khóa tài khoản / đổi quyền / đổi mật khẩu có hiệu lực ngay */
export const getUser = cache(async (): Promise<SessionUser | null> => {
  const store = await cookies();
  const session = await verifySession(store.get(SESSION_COOKIE)?.value);
  if (!session) return null;
  const user = await prisma.user.findUnique({ where: { id: session.id } });
  if (!user?.active || user.sessionVersion !== session.v) return null;
  return { id: user.id, username: user.username, name: user.name, role: user.role };
});

/** Lưu phiên đăng nhập vào cookie. Vào bằng https thì cookie chỉ được gửi qua https. */
export async function startSession(user: SessionUser & { sessionVersion: number }) {
  const token = await signSession({ id: user.id, username: user.username, name: user.name, role: user.role, v: user.sessionVersion });
  (await cookies()).set(SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.COOKIE_SECURE === "true" || (await requestInfo()).https,
    path: "/",
    maxAge: 60 * 60 * 24 * 30,
  });
}

export async function requireUser(): Promise<SessionUser> {
  const user = await getUser();
  if (!user) redirect("/login");
  return user;
}

export async function requireAdmin(): Promise<SessionUser> {
  const user = await requireUser();
  if (user.role !== "ADMIN") throw new Error("Chỉ quản trị viên mới được làm việc này.");
  return user;
}
