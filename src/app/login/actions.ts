"use server";
import bcrypt from "bcryptjs";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/db";
import { startSession } from "@/lib/auth";
import { passwordProblem } from "@/lib/password";
import { requestInfo } from "@/lib/request";
import { SESSION_COOKIE } from "@/lib/session";
import { clearAttempt, loginLimits, takeAttempt } from "@/lib/throttle";

// So với mật khẩu giả khi tài khoản không tồn tại, để thời gian trả lời không làm lộ tên đăng nhập nào có thật
const DUMMY_HASH = bcrypt.hashSync("khong-co-tai-khoan", 10);

export async function login(_: { error?: string; username?: string } | undefined, form: FormData): Promise<{ error?: string; username?: string }> {
  const username = String(form.get("username") ?? "").trim().toLowerCase();
  const password = String(form.get("password") ?? "");
  if (!username || !password) return { error: "Nhập tên đăng nhập và mật khẩu.", username };

  const { ip, fromInternet } = await requestInfo();
  const limits = loginLimits(username, ip);
  const wait = await takeAttempt(limits);
  if (wait) return { error: `Nhập sai quá nhiều lần. Thử lại sau ${wait} phút.`, username };

  // Lần đầu chạy: tự tạo tài khoản quản trị từ ADMIN_USERNAME / ADMIN_PASSWORD trong .env
  if ((await prisma.user.count()) === 0) {
    const u = (process.env.ADMIN_USERNAME ?? "admin").toLowerCase();
    const p = process.env.ADMIN_PASSWORD;
    if (p) await prisma.user.create({ data: { username: u, name: "Quản trị", role: "ADMIN", passwordHash: await bcrypt.hash(p, 10) } });
  }

  const user = await prisma.user.findUnique({ where: { username } });
  const correct = await bcrypt.compare(password, user?.passwordHash ?? DUMMY_HASH);
  if (!user?.active || !correct) {
    return { error: "Sai tên đăng nhập hoặc mật khẩu.", username };
  }
  await clearAttempt(limits);
  if (fromInternet && passwordProblem(password, username)) {
    return { error: "Mật khẩu này quá yếu để dùng qua internet. Hãy đổi mật khẩu mạnh hơn khi ở mạng nội bộ của cửa hàng, hoặc nhờ quản trị viên đặt lại.", username };
  }
  await startSession(user);
  redirect("/");
}

export async function logout() {
  (await cookies()).delete(SESSION_COOKIE);
  redirect("/login");
}
