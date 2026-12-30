/** Tính giá hàng order từ Mỹ. Dùng chung cho màn hình (tính ngay khi gõ) và máy chủ. */

/** Mức thuế bán hàng chung của bang California; nhiều thành phố thu thêm nên có thể sửa */
export const CA_TAX = 7.25;

export type QuoteInput = { priceUsd: number; taxPct: number; rate: number; weightKg: number; shipPerKg: number; markupPct: number };
/** Các mức dùng chung cho mọi món, quản trị đặt. rate = 0: chưa có tỷ giá */
export type OrderTerms = Pick<QuoteInput, "taxPct" | "rate" | "shipPerKg" | "markupPct">;

/** Bỏ sai số của số thực trước khi làm tròn (1.005 * 100 = 100.49999…) */
const round = (v: number) => Math.round(Number(v.toFixed(6)));

export function orderPrice(q: QuoteInput) {
  const tax = round(q.priceUsd * q.taxPct) / 100;
  const totalUsd = round((q.priceUsd + tax) * 100) / 100;
  const cost = round(totalUsd * q.rate);
  const ship = round(q.weightKg * q.shipPerKg);
  const markup = round(((cost + ship) * q.markupPct) / 100);
  return { tax, totalUsd, cost, ship, markup, price: cost + ship + markup };
}

/** Viết như trên hóa đơn Mỹ, giống nhau ở cả hai ngôn ngữ */
export const usd = (v: number) => new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" }).format(v);

/** Các mức đang áp dụng, gửi kèm khi lưu để biết người dùng có đang nhìn số cũ không */
export const termsKey = (x: OrderTerms) => [x.rate, x.shipPerKg, x.markupPct].join("|");
