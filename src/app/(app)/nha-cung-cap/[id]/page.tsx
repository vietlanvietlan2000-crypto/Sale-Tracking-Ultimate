import Link from "next/link";
import { notFound } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { dateVN, isoDay, methodLabel, money, num } from "@/lib/format";
import { supplierDebts } from "@/lib/services";
import CashForm from "@/components/CashForm";
import { SupplierForm } from "@/components/EntityForms";
import { PageHeader, Stat } from "@/components/ui";

export default async function SupplierDetail({ params }: { params: Promise<{ id: string }> }) {
  const isAdmin = (await requireUser()).role === "ADMIN";
  const { id } = await params;
  const s = await prisma.supplier.findUnique({
    where: { id },
    include: { purchases: { where: { status: "COMPLETED" }, orderBy: { date: "asc" } }, cashEntries: { orderBy: { date: "asc" } } },
  });
  if (!s) notFound();
  const debt = (await supplierDebts([id])).get(id) ?? 0;
  type Row = { date: Date; at: Date; label: React.ReactNode; inc: number; dec: number };
  const rows: Row[] = [
    ...s.purchases.map((p) => ({ date: p.date, at: p.createdAt, label: <Link href={`/mua-hang/${p.id}`} className="text-brand-600 hover:underline">Đơn mua {p.code}</Link>, inc: num(p.total), dec: 0 })),
    ...s.cashEntries.map((e) => ({
      date: e.date,
      at: e.createdAt,
      label: <span>{e.code} · {e.category} · {methodLabel[e.method]}{e.note ? ` · ${e.note}` : ""}</span>,
      inc: e.type === "IN" ? num(e.amount) : 0,
      dec: e.type === "OUT" ? num(e.amount) : 0,
    })),
  ].sort((a, b) => a.date.getTime() - b.date.getTime() || a.at.getTime() - b.at.getTime());
  let bal = num(s.openingDebt);
  const total = s.purchases.reduce((t, x) => t + num(x.total), 0);
  const plain = { ...s, openingDebt: num(s.openingDebt) };
  return (
    <>
      <PageHeader title={s.name} subtitle={`${s.code}${s.phone ? " · " + s.phone : ""}${s.taxCode ? " · MST " + s.taxCode : ""}`}>
        <Link href="/nha-cung-cap" className="btn">← Danh sách</Link>
        <SupplierForm s={plain} isAdmin={isAdmin} />
        <CashForm type="OUT" today={isoDay()} categories={["Trả nợ NCC"]} fixedSupplier={s} defaultCategory="Trả nợ NCC" defaultAmount={Math.max(debt, 0)} trigger="💸 Trả nợ NCC" triggerClass="btn btn-primary" />
      </PageHeader>
      <div className="mb-4 grid grid-cols-2 gap-3 sm:grid-cols-3">
        <Stat label="Mình còn nợ NCC" value={money(debt)} tone={debt > 0 ? "warn" : "good"} />
        <Stat label="Tổng nhập hàng" value={money(total)} />
        <Stat label="Số đơn mua" value={String(s.purchases.length)} />
      </div>
      <div className="card overflow-x-auto">
        <div className="border-b border-slate-100 px-4 py-3 font-semibold">Sổ chi tiết công nợ phải trả</div>
        <table className="table">
          <thead><tr><th>Ngày</th><th>Diễn giải</th><th className="num">Phát sinh nợ</th><th className="num">Đã trả</th><th className="num">Còn nợ</th></tr></thead>
          <tbody>
            <tr><td></td><td className="text-slate-500">Nợ đầu kỳ</td><td></td><td></td><td className="num">{money(bal)}</td></tr>
            {rows.map((r, i) => {
              bal += r.inc - r.dec;
              return (
                <tr key={i}>
                  <td>{dateVN(r.date)}</td><td>{r.label}</td>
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
