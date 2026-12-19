"use server";
import bcrypt from "bcryptjs";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/db";
import { SESSION_COOKIE, signSession } from "@/lib/session";

export async function login(_: { error?: string; username?: string } | undefined, form: FormData): Promise<{ error?: string; username?: string }> {
  const username = String(form.get("username") ?? "").trim().toLowerCase();
  const password = String(form.get("password") ?? "");
  if (!username || !password) return { error: "Nhập tên đăng nhập và mật khẩu.", username };

  // Lần đầu chạy: tự tạo tài khoản quản trị từ ADMIN_USERNAME / ADMIN_PASSWORD trong .env
  if ((await prisma.user.count()) === 0) {
    const u = (process.env.ADMIN_USERNAME ?? "admin").toLowerCase();
    const p = process.env.ADMIN_PASSWORD;
    if (p) await prisma.user.create({ data: { username: u, name: "Quản trị", role: "ADMIN", passwordHash: await bcrypt.hash(p, 10) } });
  }

  const user = await prisma.user.findUnique({ where: { username } });
  if (!user || !user.active || !(await bcrypt.compare(password, user.passwordHash))) {
    return { error: "Sai tên đăng nhập hoặc mật khẩu.", username };
  }
  const token = await signSession({ id: user.id, username: user.username, name: user.name, role: user.role });
  (await cookies()).set(SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.COOKIE_SECURE === "true",
    path: "/",
    maxAge: 60 * 60 * 24 * 30,
  });
  redirect("/");
}

export async function logout() {
  (await cookies()).delete(SESSION_COOKIE);
  redirect("/login");
}
