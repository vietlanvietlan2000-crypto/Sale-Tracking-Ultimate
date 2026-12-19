import { redirect } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { dateVN, dayRange, money, qty } from "@/lib/format";
import { rangeParams } from "@/lib/options";
import { dailyRevenue, profitSummary, topProducts } from "@/lib/reports";
import BarChart from "@/components/BarChart";
import PrintButton from "@/components/PrintButton";
import { DateFilter, PageHeader, Stat } from "@/components/ui";

export default async function ReportsPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  if ((await requireUser()).role !== "ADMIN") redirect("/");
  const { from, to } = rangeParams(await searchParams);
  const range = dayRange(from, to);
  const [sum, daily, top] = await Promise.all([profitSummary(range), dailyRevenue(range), topProducts(range, 15)]);
  return (
    <>
      <PageHeader title="Báo cáo kinh doanh" subtitle={`${dateVN(range.gte)} – ${dateVN(to + "T00:00:00+07:00")}`}><PrintButton /></PageHeader>
      <DateFilter from={from} to={to} />
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="Doanh thu thuần" value={money(sum.revenue)} hint={`${sum.orders} đơn · CK ${money(sum.discount)}`} />
        <Stat label="Giá vốn hàng bán" value={money(sum.costOfGoods)} />
        <Stat label="Lợi nhuận gộp" value={money(sum.grossProfit)} tone={sum.grossProfit >= 0 ? "good" : "bad"} hint={sum.revenue ? `Biên ${((sum.grossProfit / sum.revenue) * 100).toFixed(1)}%` : undefined} />
        <Stat label="Lợi nhuận ròng" value={money(sum.netProfit)} tone={sum.netProfit >= 0 ? "good" : "bad"} hint={`Sau ${money(sum.expenseTotal)} chi phí`} />
      </div>
      <div className="mt-4 grid gap-4 lg:grid-cols-3">
        <div className="card card-pad lg:col-span-2">
          <div className="mb-3 font-semibold">Doanh thu theo ngày</div>
          {daily.length ? <BarChart data={daily.map((d) => ({ label: d.day.slice(8) + "/" + d.day.slice(5, 7), value: d.revenue, title: `${dateVN(d.day + "T00:00:00+07:00")}: ${money(d.revenue)} (${d.orders} đơn)` }))} /> : <p className="text-sm text-slate-500">Không có dữ liệu.</p>}
        </div>
        <div className="card card-pad">
          <div className="mb-3 font-semibold">Chi phí vận hành</div>
          {sum.expenses.length === 0 ? <p className="text-sm text-slate-500">Không có chi phí.</p> : (
            <ul className="space-y-1.5 text-sm">
              {sum.expenses.map((e) => <li key={e.category} className="flex justify-between"><span>{e.category}</span><span className="tabular-nums">{money(e.amount)}</span></li>)}
              <li className="flex justify-between border-t border-slate-100 pt-1.5 font-semibold"><span>Tổng</span><span>{money(sum.expenseTotal)}</span></li>
            </ul>
          )}
        </div>
      </div>
      <div className="card mt-4 overflow-x-auto">
        <div className="border-b border-slate-100 px-4 py-3 font-semibold">Sản phẩm bán chạy</div>
        <table className="table">
          <thead><tr><th>Sản phẩm</th><th className="num">Số lượng</th><th className="num">Doanh thu</th><th className="num">Lợi nhuận gộp</th></tr></thead>
          <tbody>
            {top.length === 0 && <tr><td colSpan={4} className="py-8 text-center text-slate-500">Không có dữ liệu.</td></tr>}
            {top.map((p) => (
              <tr key={p.id}><td>{p.name}</td><td className="num">{qty(p.qty)} {p.unit}</td><td className="num">{money(p.revenue)}</td><td className="num">{money(p.profit)}</td></tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}
