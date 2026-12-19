import type { Prisma } from "@prisma/client";

type Num = number | string | Prisma.Decimal | null | undefined;

export function num(v: Num): number {
  if (v === null || v === undefined || v === "") return 0;
  const n = typeof v === "number" ? v : Number(v.toString());
  return Number.isFinite(n) ? n : 0;
}

const moneyFmt = new Intl.NumberFormat("vi-VN");
export function money(v: Num) {
  return moneyFmt.format(Math.round(num(v))) + " ₫";
}

export function qty(v: Num) {
  return new Intl.NumberFormat("vi-VN", { maximumFractionDigits: 3 }).format(num(v));
}

export function shortMoney(v: Num) {
  const n = num(v);
  const abs = Math.abs(n);
  if (abs >= 1e9) return (n / 1e9).toFixed(1).replace(/\.0$/, "") + " tỷ";
  if (abs >= 1e6) return (n / 1e6).toFixed(1).replace(/\.0$/, "") + " tr";
  if (abs >= 1e3) return Math.round(n / 1e3) + "k";
  return String(Math.round(n));
}

/** Ngày theo giờ Việt Nam, dạng dd/mm/yyyy */
export function dateVN(d: Date | string | null | undefined) {
  if (!d) return "";
  return new Intl.DateTimeFormat("vi-VN", { timeZone: "Asia/Ho_Chi_Minh", day: "2-digit", month: "2-digit", year: "numeric" }).format(new Date(d));
}

/** yyyy-mm-dd theo giờ Việt Nam, dùng cho input[type=date] */
export function isoDay(d: Date | string = new Date()) {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Ho_Chi_Minh" }).format(new Date(d));
}

/** Chuyển yyyy-mm-dd (giờ VN) thành Date lúc 00:00 giờ VN */
export function parseDay(s: string): Date {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) throw new Error("Ngày không hợp lệ.");
  return new Date(`${s}T00:00:00+07:00`);
}

export function dayRange(from: string, to: string) {
  const start = parseDay(from);
  const end = new Date(parseDay(to).getTime() + 86400000);
  return { gte: start, lt: end };
}

export const methodLabel: Record<string, string> = { CASH: "Tiền mặt", BANK: "Chuyển khoản" };
