import "server-only";
import { Prisma } from "@prisma/client";
import { prisma } from "./db";

const WINDOW_MS = 15 * 60_000;

export type Limit = { key: string; max: number };

/** Mạng IPv6 cấp cho mỗi nhà cả một dải /64, nên đếm theo dải thay vì từng địa chỉ */
const network = (ip: string) => (ip.includes(":") && !ip.startsWith("::") ? ip.split(":").slice(0, 4).join(":") : ip);

export function loginLimits(username: string, ip: string): Limit[] {
  const user = username.slice(0, 64);
  return [
    { key: `pair:${user}|${network(ip)}`, max: 5 }, // một người gõ sai
    { key: `ip:${network(ip)}`, max: 30 }, // một nơi thử nhiều tài khoản
    { key: `user:${user}`, max: 50 }, // nhiều nơi cùng dò một tài khoản
  ];
}

/**
 * Ghi nhận một lần thử TRƯỚC khi kiểm tra mật khẩu, để gửi dồn dập cùng lúc cũng không vượt được giới hạn.
 * Trả về số phút phải chờ, hoặc 0 nếu được thử.
 */
export async function takeAttempt(limits: Limit[]): Promise<number> {
  const now = new Date();
  const resetAt = new Date(now.getTime() + WINDOW_MS);
  const sorted = [...limits].sort((a, b) => (a.key < b.key ? -1 : 1));
  const rows = await prisma.$queryRaw<{ key: string; count: number; resetAt: Date }[]>`
    INSERT INTO "LoginAttempt" ("key", "count", "resetAt")
    VALUES ${Prisma.join(sorted.map((l) => Prisma.sql`(${l.key}, 1, ${resetAt}::timestamptz)`))}
    ON CONFLICT ("key") DO UPDATE SET
      "count" = CASE WHEN "LoginAttempt"."resetAt" < ${now}::timestamptz THEN 1 ELSE "LoginAttempt"."count" + 1 END,
      "resetAt" = CASE WHEN "LoginAttempt"."resetAt" < ${now}::timestamptz THEN EXCLUDED."resetAt" ELSE "LoginAttempt"."resetAt" END
    RETURNING "key", "count", "resetAt"`;
  const blocked = rows.filter((r) => r.count > limits.find((l) => l.key === r.key)!.max);
  return blocked.length ? Math.max(1, ...blocked.map((r) => Math.ceil((r.resetAt.getTime() - now.getTime()) / 60_000))) : 0;
}

/** Nhập đúng: xóa số lần sai của người này, trả lại lượt đã tính cho các giới hạn chung */
export async function clearAttempt([own, ...shared]: Limit[]) {
  await prisma.loginAttempt.deleteMany({ where: { OR: [{ key: own.key }, { resetAt: { lt: new Date() } }] } });
  if (shared.length) await prisma.loginAttempt.updateMany({ where: { key: { in: shared.map((l) => l.key) }, count: { gt: 0 } }, data: { count: { decrement: 1 } } });
}
