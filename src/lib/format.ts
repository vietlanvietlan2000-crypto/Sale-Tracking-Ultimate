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

/** Tên quỹ của phiếu trong các dòng diễn giải: "tiền mặt", "chuyển khoản Vietcombank 1234" */
export const fundText = (e: { method: string; bankAccount?: { name: string } | null }, tr: (s: string) => string) =>
  tr(methodLabel[e.method]).toLowerCase() + (e.bankAccount ? ` ${e.bankAccount.name}` : "");

/** Chuyển tiền giữa các quỹ của cửa hàng: không phải doanh thu hay chi phí */
export const TRANSFER = "Chuyển quỹ";

/** Trả nợ đối tác vận chuyển / được hoàn lại. Không phải chi phí, vì phí vận chuyển đã tính vào chi phí ở từng đơn. */
export const CARRIER_PAY = "Trả phí vận chuyển";
export const CARRIER_REFUND = "Đối tác vận chuyển hoàn tiền";

/** Tiền khách cọc cho đơn đặt trước, và tiền cọc trả lại khi hủy đơn đặt */
export const DEPOSIT = "Khách đặt cọc";
export const DEPOSIT_REFUND = "Hoàn tiền cọc";

/** Số ngày từ hôm nay đến ngày đó (âm là đã qua), tính theo ngày Việt Nam */
export const daysUntil = (d: Date) => Math.round((parseDay(isoDay(d)).getTime() - parseDay(isoDay()).getTime()) / 86400000);

/** Phiếu thu / chi được lập cùng lúc với đơn (khác với phiếu thu / trả nợ lập về sau) */
export const isOrderEntry = (e: { category: string; saleId: string | null; purchaseId: string | null; preOrder?: { status: string } | null }) =>
  // Cọc thu nhầm thì xóa được khi đơn đặt còn chờ; đã giao hoặc đã hủy thì phải giữ để khớp với đơn
  (Boolean(e.saleId || e.purchaseId) || (Boolean(e.preOrder) && e.preOrder?.status !== "OPEN")) && e.category !== "Thu nợ khách" && e.category !== "Trả nợ NCC";
