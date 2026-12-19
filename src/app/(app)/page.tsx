import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { dateVN, dayRange, isoDay, money, num, qty, shortMoney } from "@/lib/format";
import { dailyRevenue, profitSummary } from "@/lib/reports";
import { customerDebts, supplierDebts } from "@/lib/services";
import BarChart from "@/components/BarChart";
import { PageHeader, Stat } from "@/components/ui";

export default async function Dashboard() {
  const isAdmin = (await requireUser()).role === "ADMIN";
  const today = isoDay();
  const start = isoDay(new Date(Date.now() - 13 * 86400000));
  const monthStart = today.slice(0, 8) + "01";
  const [todaySum, monthSum, daily, cash, cDebts, sDebts, recent, products] = await Promise.all([
    profitSummary(dayRange(today, today)),
    profitSummary(dayRange(monthStart, today)),
    dailyRevenue(dayRange(start, today)),
    prisma.cashEntry.groupBy({ by: ["type", "method"], _sum: { amount: true } }),
    customerDebts(),
    supplierDebts(),
    prisma.sale.findMany({ where: { status: "COMPLETED" }, include: { customer: true }, orderBy: { createdAt: "desc" }, take: 8 }),
    prisma.product.findMany({ where: { active: true }, select: { id: true, name: true, stock: true, minStock: true, unit: true } }),
  ]);
  const bal = (m: string) => cash.filter((c) => c.method === m).reduce((s, c) => s + (c.type === "IN" ? 1 : -1) * num(c._sum.amount), 0);
  const receivable = [...cDebts.values()].reduce((s, d) => s + Math.max(d, 0), 0);
  const payable = [...sDebts.values()].reduce((s, d) => s + Math.max(d, 0), 0);
  const low = products.filter((p) => num(p.stock) <= num(p.minStock)).slice(0, 8);
  const byDay = new Map(daily.map((d) => [d.day, d]));
  const chart = Array.from({ length: 14 }, (_, i) => {
    const day = isoDay(new Date(Date.now() - (13 - i) * 86400000));
    const v = byDay.get(day)?.revenue ?? 0;
    return { label: day.slice(8) + "/" + day.slice(5, 7), value: v, title: `${dateVN(day)}: ${money(v)}` };
  });

  return (
    <>
      <PageHeader title="Tổng quan" subtitle={`Hôm nay ${dateVN(new Date())}`}>
        <Link href="/ban-hang/moi" className="btn btn-primary">+ Đơn bán</Link>
        <Link href="/mua-hang/moi" className="btn">+ Đơn mua</Link>
        <Link href="/so-quy" className="btn">Sổ quỹ</Link>
      </PageHeader>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="Doanh thu hôm nay" value={money(todaySum.revenue)} hint={`${todaySum.orders} đơn${isAdmin ? ` · LN gộp ${shortMoney(todaySum.grossProfit)}` : ""}`} />
        <Stat label="Doanh thu tháng này" value={money(monthSum.revenue)} hint={`${monthSum.orders} đơn`} />
        {isAdmin && <Stat label="Lợi nhuận tháng" value={money(monthSum.netProfit)} tone={monthSum.netProfit >= 0 ? "good" : "bad"} hint="Sau giá vốn & chi phí" />}
        <Stat label="Tiền mặt / Ngân hàng" value={shortMoney(bal("CASH")) + " / " + shortMoney(bal("BANK"))} hint={`Tổng quỹ ${money(bal("CASH") + bal("BANK"))}`} />
        <Stat label="Khách nợ mình" value={money(receivable)} tone={receivable ? "warn" : "default"} />
        <Stat label="Mình nợ NCC" value={money(payable)} tone={payable ? "warn" : "default"} />
      </div>
      <div className="mt-4 grid gap-4 lg:grid-cols-3">
        <div className="card card-pad lg:col-span-2">
          <div className="mb-3 font-semibold">Doanh thu 14 ngày gần nhất</div>
          <BarChart data={chart} />
        </div>
        <div className="card card-pad">
          <div className="mb-3 flex items-center justify-between font-semibold">Sắp hết hàng <Link href="/san-pham?filter=low" className="text-xs font-normal text-brand-600">Xem tất cả</Link></div>
          {low.length === 0 ? <p className="text-sm text-slate-500">Kho đang ổn.</p> : (
            <ul className="space-y-1.5 text-sm">
              {low.map((p) => (
                <li key={p.id} className="flex justify-between gap-2"><span className="truncate">{p.name}</span><span className={num(p.stock) <= 0 ? "text-red-600" : "text-amber-600"}>{qty(p.stock)} {p.unit}</span></li>
              ))}
            </ul>
          )}
        </div>
      </div>
      <div className="card mt-4 overflow-x-auto">
        <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3 font-semibold">Đơn bán gần đây <Link href="/ban-hang" className="text-xs font-normal text-brand-600">Xem tất cả</Link></div>
        <table className="table">
          <tbody>
            {recent.length === 0 && <tr><td className="py-8 text-center text-slate-500">Chưa có đơn bán nào. <Link href="/ban-hang/moi" className="text-brand-600">Tạo đơn đầu tiên →</Link></td></tr>}
            {recent.map((s) => (
              <tr key={s.id}>
                <td><Link href={`/ban-hang/${s.id}`} className="font-medium text-brand-600 hover:underline">{s.code}</Link></td>
                <td>{dateVN(s.date)}</td>
                <td>{s.customer?.name ?? (s.guestName || "Khách lẻ")}</td>
                <td className="num font-medium">{money(s.total)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}
