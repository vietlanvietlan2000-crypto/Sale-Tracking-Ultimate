import { redirect } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { dateVN, dayRange, isoDay } from "@/lib/format";
import { getI18n } from "@/lib/i18n-server";
import { rangeParams } from "@/lib/options";
import { dailyRevenue, profitSummary, topProducts } from "@/lib/reports";
import BarChart from "@/components/BarChart";
import PrintButton from "@/components/PrintButton";
import { DateFilter, PageHeader, Stat } from "@/components/ui";

export default async function ReportsPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  if ((await requireUser()).role !== "ADMIN") redirect("/");
  const { t, tr, money, qty } = await getI18n();
  const { from, to } = rangeParams(await searchParams);
  const range = dayRange(from, to);
  const [sum, daily, top] = await Promise.all([profitSummary(range), dailyRevenue(range), topProducts(range, 15)]);
  // Điền cả ngày không có đơn để trục thời gian liền mạch (khoảng lọc quá dài thì chỉ hiện ngày có đơn)
  const span = Math.round((range.lt.getTime() - range.gte.getTime()) / 86400000);
  const byDay = new Map(daily.map((d) => [d.day, d]));
  const days = span > 92 ? daily : Array.from({ length: span }, (_, i) => {
    const day = isoDay(new Date(range.gte.getTime() + i * 86400000));
    return byDay.get(day) ?? { day, revenue: 0, orders: 0 };
  });
  return (
    <>
      <PageHeader title={t("Báo cáo kinh doanh")} subtitle={`${dateVN(range.gte)} – ${dateVN(to + "T00:00:00+07:00")}`}><PrintButton /></PageHeader>
      <DateFilter from={from} to={to} />
      <div className="stats lg:grid-cols-4">
        <Stat label={t("Doanh thu thuần")} value={money(sum.revenue)} hint={t("{n} đơn, chiết khấu {money}", { n: sum.orders, money: money(sum.discount) })} />
        <Stat label={t("Giá vốn hàng bán")} value={money(sum.costOfGoods)} />
        <Stat label={t("Lợi nhuận gộp")} value={money(sum.grossProfit)} tone={sum.grossProfit >= 0 ? "good" : "bad"} hint={sum.revenue ? t("Biên {n}%", { n: ((sum.grossProfit / sum.revenue) * 100).toFixed(1) }) : undefined} />
        <Stat label={t("Lợi nhuận ròng")} value={money(sum.netProfit)} tone={sum.netProfit >= 0 ? "good" : "bad"} hint={t("Sau {money} chi phí", { money: money(sum.expenseTotal) })} />
      </div>
      <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-3">
        <div className="card card-pad lg:col-span-2">
          <h2 className="card-title mb-5">{t("Doanh thu theo ngày")}</h2>
          {daily.length ? <BarChart data={days.map((d) => ({ label: d.day.slice(8) + "/" + d.day.slice(5, 7), value: d.revenue, title: `${dateVN(d.day + "T00:00:00+07:00")}: ${money(d.revenue)} (${t("{n} đơn", { n: d.orders })})` }))} /> : <p className="text-sm text-muted">{t("Không có dữ liệu.")}</p>}
        </div>
        <div className="card card-pad">
          <h2 className="card-title mb-3">{t("Chi phí vận hành")}</h2>
          {sum.expenses.length === 0 ? <p className="text-sm text-muted">{t("Không có chi phí.")}</p> : (
            <ul className="space-y-1.5 text-sm">
              {sum.expenses.map((e) => <li key={e.category} className="flex justify-between"><span>{tr(e.category)}</span><span className="tabular-nums">{money(e.amount)}</span></li>)}
              <li className="flex justify-between border-t border-line pt-1.5 font-semibold"><span>{t("Tổng")}</span><span>{money(sum.expenseTotal)}</span></li>
            </ul>
          )}
        </div>
      </div>
      {daily.length > 0 && (
        <details className="card mt-4">
          <summary className="card-title cursor-pointer px-4 py-4">{t("Bảng số liệu theo ngày")}</summary>
          <table className="table border-t border-line">
            <thead><tr><th>{t("Ngày")}</th><th className="num">{t("Số đơn")}</th><th className="num">{t("Doanh thu")}</th></tr></thead>
            <tbody>{daily.map((d) => <tr key={d.day}><td>{dateVN(d.day + "T00:00:00+07:00")}</td><td className="num">{d.orders}</td><td className="num">{money(d.revenue)}</td></tr>)}</tbody>
          </table>
        </details>
      )}
      <div className="card mt-4 overflow-x-auto">
        <div className="border-b border-line card-title px-4 py-4">{t("Sản phẩm bán chạy")}</div>
        <table className="table stack table-hover">
          <thead><tr><th>{t("Sản phẩm")}</th><th className="num">{t("Số lượng")}</th><th className="num">{t("Doanh thu")}</th><th className="num">{t("Lợi nhuận gộp")}</th></tr></thead>
          <tbody>
            {top.length === 0 && <tr><td colSpan={4} className="wide py-8 text-center text-muted">{t("Không có dữ liệu.")}</td></tr>}
            {top.map((p) => (
              <tr key={p.id}><td className="wide font-medium">{p.name}</td><td data-label={t("Số lượng")} className="num">{qty(p.qty)} {p.unit}</td><td data-label={t("Doanh thu")} className="num">{money(p.revenue)}</td><td data-label={t("Lợi nhuận gộp")} className="num">{money(p.profit)}</td></tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}
