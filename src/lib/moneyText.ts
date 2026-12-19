/*
 * Chuyển qua lại giữa chữ trong ô nhập tiền và số.
 * "Chuỗi gốc" chỉ có chữ số, dấu trừ ở đầu và tối đa một dấu chấm thập phân, ví dụ "1250000.5".
 */
const MAX_INT = 13; // Decimal(15, 2) trong database
const MAX_DEC = 2;

export type Marks = { group: string; dec: string };
export const marksOf = (locale: "vi" | "en"): Marks => (locale === "en" ? { group: ",", dec: "." } : { group: ".", dec: "," });

/** Chữ người dùng đang gõ -> chuỗi gốc. Dấu phân cách hàng nghìn và ký tự lạ bị bỏ. */
export function cleanTyped(text: string, dec: string, negative = false) {
  const minus = negative && text.trim().startsWith("-") ? "-" : "";
  const at = text.indexOf(dec);
  const digits = (s: string) => s.replace(/\D/g, "");
  const int = digits(at < 0 ? text : text.slice(0, at)).replace(/^0+(?=\d)/, "").slice(0, MAX_INT);
  return minus + (at < 0 ? int : `${int || "0"}.${digits(text.slice(at)).slice(0, MAX_DEC)}`);
}

/** Số dán từ nơi khác có thể viết kiểu Việt hoặc kiểu Anh: 1.250.000 ₫, 1,250,000.50, 1250000 */
export function cleanPasted(text: string, negative = false) {
  const last = Math.max(text.lastIndexOf("."), text.lastIndexOf(","));
  if (last < 0) return cleanTyped(text, ".", negative);
  const once = text.split(text[last]).length === 2;
  const tail = text.slice(last + 1).match(/^\d*/)![0].length;
  const isDecimal = once && tail > 0 && tail <= MAX_DEC;
  const int = (isDecimal ? text.slice(0, last) : text).replace(/[.,]/g, "");
  return cleanTyped(isDecimal ? `${int}.${text.slice(last + 1)}` : int, ".", negative);
}

/** Chuỗi gốc -> chữ hiện trong ô, có dấu phân cách hàng nghìn */
export function showRaw(raw: string, { group, dec }: Marks) {
  const [int, frac] = raw.split(".");
  return int.replace(/\B(?=(\d{3})+(?!\d))/g, group) + (frac === undefined ? "" : dec + frac);
}

const round = (v: number) => Math.round(v * 100) / 100;
export const toNumber = (raw: string) => (/\d/.test(raw) ? Number(raw) : null);
/** 0 để trống, để người dùng không phải xóa số 0 trước khi gõ */
export const toRaw = (v: number | null | undefined) => (v ? String(round(v)) : "");
/** Ô đang hiện đúng số này chưa; ô trống tính là 0 */
export const sameNumber = (raw: string, v: number | null | undefined) => (toNumber(raw) ?? 0) === round(v ?? 0);
