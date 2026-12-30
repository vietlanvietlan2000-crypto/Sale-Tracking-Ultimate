import { ChevronLeft, ChevronRight, Inbox } from "lucide-react";
import Link from "next/link";
import { getI18n } from "@/lib/i18n-server";
import { daysUntil, isoDay, num } from "@/lib/format";
import Filters from "./Filters";
import QuickRanges from "./QuickRanges";

export function PageHeader({ title, subtitle, children }: { title: string; subtitle?: string; children?: React.ReactNode }) {
  return (
    <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
      <div className="min-w-0">
        <h1 className="page-title"><span className="neon">{title}</span></h1>
        {subtitle && <p className="mt-1 text-sm text-muted">{subtitle}</p>}
      </div>
      {children && <div className="no-print flex flex-wrap gap-2">{children}</div>}
    </div>
  );
}

export function Stat({ label, value, hint, tone = "default", href }: { label: string; value: string; hint?: string; tone?: "default" | "good" | "bad" | "warn"; href?: string }) {
  const color = { default: "glow", good: "text-good", bad: "text-bad", warn: "text-warn" }[tone];
  const body = (
    <>
      <div className="text-xs font-medium text-muted sm:text-sm">{label}</div>
      <div className={`mt-1.5 text-lg font-bold tabular-nums [overflow-wrap:anywhere] sm:text-2xl ${color}`}>{value}</div>
      {hint && <div className="mt-1 text-xs text-muted">{hint}</div>}
    </>
  );
  return href ? <Link href={href} className="card card-pad block transition-colors hover:border-accent">{body}</Link> : <div className="card card-pad">{body}</div>;
}

export function Empty({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex flex-col items-center gap-3 px-4 py-14 text-center text-sm text-muted">
      <Inbox className="size-8 opacity-60" strokeWidth={1.5} />
      <div>{children}</div>
    </div>
  );
}

/** Đơn chỉ "Hoàn thành" khi đã thanh toán đủ */
export async function StatusBadge({ status, remaining }: { status: string; remaining: number }) {
  const { t } = await getI18n();
  if (status === "CANCELLED") return <span className="badge badge-mute">{t("Đã hủy")}</span>;
  if (remaining > 0) return <span className="badge badge-warn">{t("Còn nợ")}</span>;
  return <span className="badge badge-good">{t("Hoàn thành")}</span>;
}

type Qty = Parameters<typeof num>[0];
/** Đơn đặt trước: "Đã có hàng" khi tồn kho đủ cho mọi món trong đơn (chưa trừ phần các đơn đặt khác) */
export async function PreOrderBadge({ order }: { order: { status: string; expectedAt: Date | null; items: { productId: string; quantity: Qty; product: { stock: Qty } }[] } }) {
  const { t } = await getI18n();
  if (order.status === "CANCELLED") return <span className="badge badge-mute">{t("Đã hủy")}</span>;
  if (order.status === "DONE") return <span className="badge badge-good">{t("Đã giao")}</span>;
  const need = new Map<string, number>();
  for (const i of order.items) need.set(i.productId, (need.get(i.productId) ?? 0) + num(i.quantity));
  if (order.items.every((i) => num(i.product.stock) >= need.get(i.productId)!)) return <span className="badge badge-good">{t("Đã có hàng")}</span>;
  if (order.expectedAt && daysUntil(order.expectedAt) < 0) return <span className="badge badge-bad">{t("Trễ {n} ngày", { n: -daysUntil(order.expectedAt) })}</span>;
  return <span className="badge badge-warn">{t("Chờ hàng về")}</span>;
}

export async function PayBadge({ total, paid }: { total: number; paid: number }) {
  const { t } = await getI18n();
  if (paid >= total) return <span className="badge badge-good">{t("Đã trả đủ")}</span>;
  if (paid > 0) return <span className="badge badge-warn">{t("Trả một phần")}</span>;
  return <span className="badge badge-bad">{t("Chưa trả")}</span>;
}

export async function Pager({ page, pages, base, params }: { page: number; pages: number; base: string; params: Record<string, string | undefined> }) {
  if (pages <= 1) return null;
  const { t } = await getI18n();
  const href = (p: number) => {
    const q = new URLSearchParams();
    for (const [k, v] of Object.entries(params)) if (v) q.set(k, v);
    q.set("page", String(p));
    return `${base}?${q}`;
  };
  return (
    <div className="no-print flex items-center justify-between gap-2 border-t border-line px-4 py-3 text-sm sm:justify-end">
      {/* <a> thay cho <Link>: xem QuickRanges */}
      {page > 1 && <a className="btn btn-sm" href={href(page - 1)}><ChevronLeft />{t("Trước")}</a>}
      <span className="text-muted">{t("Trang {page}/{pages}", { page, pages })}</span>
      {page < pages && <a className="btn btn-sm" href={href(page + 1)}>{t("Sau")}<ChevronRight /></a>}
    </div>
  );
}

/** Bộ lọc khoảng ngày + tìm kiếm */
export async function DateFilter({ from, to, q, extra, placeholder }: { from: string; to: string; q?: string; extra?: React.ReactNode; placeholder?: string }) {
  const { t } = await getI18n();
  return (
    <Filters q={q} placeholder={placeholder} footer={<QuickRanges from={from} to={to} today={isoDay()} />}>
      <div>
        <label className="label" htmlFor="from">{t("Từ ngày")}</label>
        <input type="date" id="from" name="from" defaultValue={from} className="input" />
      </div>
      <div>
        <label className="label" htmlFor="to">{t("Đến ngày")}</label>
        <input type="date" id="to" name="to" defaultValue={to} className="input" />
      </div>
      {extra}
    </Filters>
  );
}
