import "server-only";
import { cache } from "react";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { prisma } from "./db";
import { SESSION_COOKIE, verifySession, type SessionUser } from "./session";

/** Đọc lại tài khoản từ database ở mỗi lượt truy cập, để khóa tài khoản / đổi quyền có hiệu lực ngay */
export const getUser = cache(async (): Promise<SessionUser | null> => {
  const store = await cookies();
  const session = await verifySession(store.get(SESSION_COOKIE)?.value);
  if (!session) return null;
  const user = await prisma.user.findUnique({ where: { id: session.id } });
  if (!user?.active) return null;
  return { id: user.id, username: user.username, name: user.name, role: user.role };
});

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
