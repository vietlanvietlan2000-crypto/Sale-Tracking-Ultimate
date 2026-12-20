import { en, enContent } from "./en";
import { num } from "./format";

export type Locale = "vi" | "en";
/** Câu tiếng Việt đã có bản dịch; thiếu bản dịch thì TypeScript báo lỗi */
export type Key = keyof typeof en;

export const LANG_COOKIE = "st_lang";
export const THEME_COOKIE = "st_theme";
/** lyn: giao diện màu hồng của LYN authentic */
export const THEMES = ["light", "dark", "lyn"] as const;
export type Theme = (typeof THEMES)[number];
export const isTheme = (v?: string): v is Theme => THEMES.includes(v as Theme);
export const FX_COOKIE = "st_fx";

/** Thông báo từ máy chủ có kèm số liệu */
const patterns: [RegExp, string][] = [
  [/^"(.+)" chỉ còn (.+) trong kho\.$/, 'Only $2 of "$1" left in stock.'],
  [/^Nhập sai quá nhiều lần\. Thử lại sau (\d+) phút\.$/, "Too many wrong attempts. Try again in $1 min."],
  [/^Đơn (\S+) chỉ còn nợ (.+)\.$/, "Order $1 only has $2 outstanding."],
  [/^Đã nhập (\d+) sản phẩm, (\d+) khách hàng, (\d+) nhà cung cấp, (\d+) đơn bán, (\d+) đơn mua, (\d+) phiếu thu\/chi\.$/, "Imported $1 products, $2 customers, $3 suppliers, $4 sales, $5 purchases and $6 vouchers."],
];

export function makeI18n(locale: Locale) {
  const isEn = locale === "en";
  const number = new Intl.NumberFormat(isEn ? "en-US" : "vi-VN");
  return {
    locale,
    /** Dịch câu chữ của giao diện */
    t(key: Key, vars: Record<string, string | number> = {}) {
      const text: string = isEn ? en[key] : key.split("|")[0];
      return text.replace(/\{(\w+)\}/g, (all, name) => String(vars[name] ?? all));
    },
    /** Dịch nội dung lấy từ dữ liệu hoặc máy chủ; không có bản dịch thì giữ nguyên */
    tr(text: string) {
      if (!isEn) return text;
      const known = enContent[text] ?? (en as Record<string, string>)[text];
      if (known) return known;
      const match = patterns.find(([re]) => re.test(text));
      return match ? text.replace(match[0], match[1]) : text;
    },
    money(v: Parameters<typeof num>[0]) {
      return number.format(Math.round(num(v))) + " ₫";
    },
    qty(v: Parameters<typeof num>[0]) {
      return new Intl.NumberFormat(isEn ? "en-US" : "vi-VN", { maximumFractionDigits: 3 }).format(num(v));
    },
    shortMoney(v: number) {
      const abs = Math.abs(v);
      const short = (div: number, unit: string) => String(Math.round((v / div) * 10) / 10).replace(".", isEn ? "." : ",") + unit;
      if (abs >= 1e9) return short(1e9, isEn ? "B" : " tỷ");
      if (abs >= 1e6) return short(1e6, isEn ? "M" : " tr");
      if (abs >= 1e3) return Math.round(v / 1e3) + "k";
      return String(Math.round(v));
    },
  };
}
