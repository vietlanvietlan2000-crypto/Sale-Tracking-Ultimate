import { PackagePlus, Plus, TrendingDown, TrendingUp, Wallet } from "lucide-react";
import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { dateVN, dayRange, isoDay, num } from "@/lib/format";
import { getI18n } from "@/lib/i18n-server";
import { dailyRevenue, profitSummary } from "@/lib/reports";
import { carrierDebts, customerDebts, fundBalances, isLow, supplierDebts } from "@/lib/services";
import BarChart from "@/components/BarChart";
import { Empty, PageHeader, Stat } from "@/components/ui";

export default async function Dashboard() {
  const isAdmin = (await requireUser()).role === "ADMIN";
  const { t, money, qty, shortMoney } = await getI18n();
  const today = isoDay();
  const start = isoDay(new Date(Date.now() - 13 * 86400000));
  const monthStart = today.slice(0, 8) + "01";
  const [todaySum, monthSum, daily, funds, cDebts, sDebts, vDebts, recent, products] = await Promise.all([
    profitSummary(dayRange(today, today)),
    profitSummary(dayRange(monthStart, today)),
    dailyRevenue(dayRange(start, today)),
    fundBalances(),
    customerDebts(),
    supplierDebts(),
    carrierDebts(),
    prisma.sale.findMany({ where: { status: "COMPLETED" }, include: { customer: true }, orderBy: { createdAt: "desc" }, take: 8 }),
    prisma.product.findMany({ where: { active: true }, select: { id: true, name: true, stock: true, minStock: true, unit: true, fromQuote: true, _count: { select: { purchaseItems: true } } } }),
  ]);
  const receivable = [...cDebts.values()].reduce((s, d) => s + Math.max(d, 0), 0);
  const payable = [...sDebts.values()].reduce((s, d) => s + Math.max(d, 0), 0);
  const carrierPayable = [...vDebts.values()].reduce((s, d) => s + Math.max(d, 0), 0);
  const low = products.filter(isLow).slice(0, 8);
  const byDay = new Map(daily.map((d) => [d.day, d]));
  const chart = Array.from({ length: 14 }, (_, i) => {
    const day = isoDay(new Date(Date.now() - (13 - i) * 86400000));
    const v = byDay.get(day)?.revenue ?? 0;
    return { label: day.slice(8) + "/" + day.slice(5, 7), value: v, title: `${dateVN(day)}: ${money(v)}` };
  });
  const yesterday = chart[12].value;
  const change = yesterday > 0 ? Math.round(((todaySum.revenue - yesterday) / yesterday) * 100) : null;

  return (
    <>
      <PageHeader title={t("Tổng quan")} subtitle={t("Hôm nay {date}", { date: dateVN(new Date()) })}>
        <Link href="/ban-hang/moi" className="btn btn-primary"><Plus />{t("Đơn bán")}</Link>
        <Link href="/mua-hang/moi" className="btn"><PackagePlus />{t("Đơn mua")}</Link>
        <Link href="/so-quy" className="btn max-sm:hidden"><Wallet />{t("Sổ quỹ")}</Link>
      </PageHeader>

      <section className="card grid grid-cols-1 gap-6 p-5 lg:grid-cols-[minmax(0,17rem)_minmax(0,1fr)] lg:gap-8">
        <div className="flex flex-col justify-between gap-5">
          <div>
            <h2 className="card-title">{t("Doanh thu hôm nay")}</h2>
            <div className="mt-2 glow text-4xl font-extrabold tracking-tight tabular-nums text-accent-text">{money(todaySum.revenue)}</div>
            <div className="mt-2 flex items-center gap-1.5 text-sm text-muted">
              {change === null ? t("{n} đơn", { n: todaySum.orders }) : (
                <>
                  {change >= 0 ? <TrendingUp className="size-4 text-accent" /> : <TrendingDown className="size-4" />}
                  {t("{n}% so với hôm qua", { n: (change > 0 ? "+" : "") + change })}
                </>
              )}
            </div>
          </div>
          <dl className="grid grid-cols-2 gap-4 border-t border-line pt-4 text-sm">
            <div><dt className="text-muted">{t("Số đơn")}</dt><dd className="mt-0.5 text-lg font-semibold">{todaySum.orders}</dd></div>
            {isAdmin && <div><dt className="text-muted">{t("Lợi nhuận gộp")}</dt><dd className="mt-0.5 text-lg font-semibold">{shortMoney(todaySum.grossProfit)}</dd></div>}
          </dl>
        </div>
        <div>
          <h2 className="card-title mb-4">{t("Doanh thu 14 ngày gần nhất")}</h2>
          <BarChart data={chart} highlightLast />
        </div>
      </section>

      <div className="stats mt-4 xl:grid-cols-4">
        <Stat label={t("Doanh thu tháng này")} value={money(monthSum.revenue)} hint={t("{n} đơn", { n: monthSum.orders })} />
        {isAdmin && <Stat label={t("Lợi nhuận tháng")} value={money(monthSum.netProfit)} tone={monthSum.netProfit >= 0 ? "good" : "bad"} hint={t("Sau giá vốn & chi phí")} />}
        <Stat label={t("Khách nợ mình")} value={money(receivable)} tone={receivable ? "warn" : "default"} href="/khach-hang?filter=debt" />
        <Stat label={t("Mình nợ NCC")} value={money(payable)} tone={payable ? "warn" : "default"} href="/nha-cung-cap?filter=debt" hint={carrierPayable ? t("Chưa gồm {money} nợ vận chuyển", { money: money(carrierPayable) }) : undefined} />
      </div>

      <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-3">
        <div className="card lg:col-span-2">
          <div className="flex items-center justify-between border-b border-line px-4 py-4 sm:px-5"><h2 className="card-title">{t("Đơn bán gần đây")}</h2><Link href="/ban-hang" className="link text-sm">{t("Xem tất cả")}</Link></div>
          {recent.length === 0 ? <Empty>{t("Chưa có đơn bán nào.")} <Link href="/ban-hang/moi" className="link">{t("Tạo đơn đầu tiên")}</Link></Empty> : (
            <ul className="divide-y divide-line">
              {recent.map((s) => (
                <li key={s.id}>
                  <Link href={`/ban-hang/${s.id}`} className="flex items-center justify-between gap-4 px-4 py-3 transition-colors hover:bg-raised/60 sm:px-5">
                    <span className="min-w-0"><span className="block truncate text-sm font-medium">{s.customer?.name ?? (s.guestName || t("Khách lẻ"))}</span><span className="text-xs text-muted">{s.code}, {dateVN(s.date)}</span></span>
                    <span className="shrink-0 font-semibold tabular-nums">{money(s.total)}</span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </div>
        <div className="space-y-4">
          <div className="card card-pad">
            <div className="mb-3 flex items-center justify-between"><h2 className="card-title">{t("Quỹ tiền")}</h2><Link href="/so-quy" className="link text-sm">{t("Sổ quỹ")}</Link></div>
            <dl className="space-y-2.5 text-sm">
              <div className="flex justify-between gap-3"><dt className="text-muted">{t("Tiền mặt")}</dt><dd className="font-medium tabular-nums">{money(funds.cash)}</dd></div>
              {funds.accounts.filter((a) => a.active || a.balance).map((a) => (
                <div key={a.id} className="flex justify-between gap-3"><dt className="min-w-0 truncate text-muted">{a.name}</dt><dd className="shrink-0 font-medium tabular-nums">{money(a.balance)}</dd></div>
              ))}
              {(funds.unassigned !== null || funds.accounts.length === 0) && (
                <div className="flex justify-between gap-3"><dt className="text-muted">{t(funds.accounts.length ? "Chưa gắn tài khoản" : "Ngân hàng")}</dt><dd className="font-medium tabular-nums">{money(funds.unassigned ?? 0)}</dd></div>
              )}
              <div className="flex items-baseline justify-between gap-3 border-t border-line pt-2.5"><dt className="font-medium">{t("Tổng quỹ")}</dt><dd className="text-lg font-semibold tabular-nums">{money(funds.total)}</dd></div>
            </dl>
          </div>
          <div className="card card-pad">
            <div className="mb-3 flex items-center justify-between"><h2 className="card-title">{t("Sắp hết hàng")}</h2><Link href="/san-pham?filter=low" className="link text-sm">{t("Xem tất cả")}</Link></div>
            {low.length === 0 ? <p className="text-sm text-muted">{t("Kho đang ổn.")}</p> : (
              <ul className="space-y-2.5 text-sm">
                {low.map((p) => (
                  <li key={p.id} className="flex justify-between gap-3"><span className="truncate">{p.name}</span><span className={`shrink-0 font-medium tabular-nums ${num(p.stock) <= 0 ? "text-bad" : "text-warn"}`}>{qty(p.stock)} {p.unit}</span></li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </div>
    </>
  );
}
