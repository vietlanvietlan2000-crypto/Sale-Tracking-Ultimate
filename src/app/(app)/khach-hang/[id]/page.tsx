import Link from "next/link";
import { notFound } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { dateVN, isoDay, methodLabel, money, num } from "@/lib/format";
import { customerDebts } from "@/lib/services";
import CashForm from "@/components/CashForm";
import { CustomerForm } from "@/components/EntityForms";
import { PageHeader, Stat } from "@/components/ui";

export default async function CustomerDetail({ params }: { params: Promise<{ id: string }> }) {
  const isAdmin = (await requireUser()).role === "ADMIN";
  const { id } = await params;
  const c = await prisma.customer.findUnique({
    where: { id },
    include: { sales: { where: { status: "COMPLETED" }, orderBy: { date: "asc" } }, cashEntries: { orderBy: { date: "asc" } } },
  });
  if (!c) notFound();
  const debt = (await customerDebts([id])).get(id) ?? 0;

  type Row = { date: Date; at: Date; label: React.ReactNode; inc: number; dec: number };
  const rows: Row[] = [
    ...c.sales.map((s) => ({ date: s.date, at: s.createdAt, label: <Link href={`/ban-hang/${s.id}`} className="text-brand-600 hover:underline">Đơn bán {s.code}</Link>, inc: num(s.total), dec: 0 })),
    ...c.cashEntries.map((e) => ({
      date: e.date,
      at: e.createdAt,
      label: <span>{e.code} · {e.category} · {methodLabel[e.method]}{e.note ? ` · ${e.note}` : ""}</span>,
      inc: e.type === "OUT" ? num(e.amount) : 0,
      dec: e.type === "IN" ? num(e.amount) : 0,
    })),
  ].sort((a, b) => a.date.getTime() - b.date.getTime() || a.at.getTime() - b.at.getTime());
  let bal = num(c.openingDebt);
  const totalSales = c.sales.reduce((s, x) => s + num(x.total), 0);
  const plain = { ...c, creditLimit: num(c.creditLimit), openingDebt: num(c.openingDebt) };

  return (
    <>
      <PageHeader title={c.name} subtitle={`${c.code}${c.phone ? " · " + c.phone : ""}${c.address ? " · " + c.address : ""}`}>
        <Link href="/khach-hang" className="btn">← Danh sách</Link>
        <CustomerForm c={plain} isAdmin={isAdmin} />
        <CashForm type="IN" today={isoDay()} categories={["Thu nợ khách"]} fixedCustomer={c} defaultCategory="Thu nợ khách" defaultAmount={Math.max(debt, 0)} trigger="💵 Thu nợ" triggerClass="btn btn-primary" />
      </PageHeader>
      <div className="mb-4 grid grid-cols-2 gap-3 sm:grid-cols-3">
        <Stat label="Công nợ hiện tại" value={money(debt)} tone={debt > 0 ? "warn" : "good"} hint={num(c.creditLimit) ? `Hạn mức ${money(c.creditLimit)}` : undefined} />
        <Stat label="Tổng mua hàng" value={money(totalSales)} />
        <Stat label="Số đơn" value={String(c.sales.length)} />
      </div>
      <div className="card overflow-x-auto">
        <div className="border-b border-slate-100 px-4 py-3 font-semibold">Sổ chi tiết công nợ</div>
        <table className="table">
          <thead><tr><th>Ngày</th><th>Diễn giải</th><th className="num">Phát sinh nợ</th><th className="num">Đã trả</th><th className="num">Còn nợ</th></tr></thead>
          <tbody>
            <tr><td></td><td className="text-slate-500">Nợ đầu kỳ</td><td></td><td></td><td className="num">{money(bal)}</td></tr>
            {rows.map((r, i) => {
              bal += r.inc - r.dec;
              return (
                <tr key={i}>
                  <td>{dateVN(r.date)}</td>
                  <td>{r.label}</td>
                  <td className="num">{r.inc ? money(r.inc) : ""}</td>
                  <td className="num text-emerald-700">{r.dec ? money(r.dec) : ""}</td>
                  <td className="num font-medium">{money(bal)}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </>
  );
}
