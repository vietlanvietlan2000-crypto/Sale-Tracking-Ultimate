import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { money, num } from "@/lib/format";
import { supplierDebts } from "@/lib/services";
import { SupplierForm } from "@/components/EntityForms";
import { Empty, PageHeader, Stat } from "@/components/ui";

export default async function SuppliersPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const isAdmin = (await requireUser()).role === "ADMIN";
  const { q = "", filter = "" } = await searchParams;
  const [raw, debts] = await Promise.all([
    prisma.supplier.findMany({
      where: q ? { OR: [{ name: { contains: q, mode: "insensitive" } }, { code: { contains: q, mode: "insensitive" } }, { phone: { contains: q } }] } : {},
      orderBy: { name: "asc" },
    }),
    supplierDebts(),
  ]);
  let rows = raw.map((c) => ({ ...c, openingDebt: num(c.openingDebt), debt: debts.get(c.id) ?? 0 }));
  if (filter === "debt") rows = rows.filter((c) => c.debt > 0).sort((a, b) => b.debt - a.debt);
  const totalDebt = [...debts.values()].reduce((s, d) => s + Math.max(d, 0), 0);
  const debtors = [...debts.values()].filter((d) => d > 0).length;
  return (
    <>
      <PageHeader title="Nhà cung cấp & công nợ" subtitle={`${rows.length} nhà cung cấp`}>
        <SupplierForm isAdmin={isAdmin} />
      </PageHeader>
      <form className="no-print mb-4 flex flex-wrap items-end gap-2">
        <div className="min-w-48 flex-1"><label className="label">Tìm kiếm</label><input name="q" defaultValue={q} className="input" placeholder="Tên, mã, số điện thoại" /></div>
        <div><label className="label">Hiển thị</label><select name="filter" defaultValue={filter} className="input"><option value="">Tất cả</option><option value="debt">Còn nợ</option></select></div>
        <button className="btn">Lọc</button>
      </form>
      <div className="mb-4 grid grid-cols-2 gap-3">
        <Stat label="Tổng phải trả" value={money(totalDebt)} tone={totalDebt ? "warn" : "default"} />
        <Stat label="NCC mình đang nợ" value={String(debtors)} />
      </div>
      <div className="card overflow-x-auto">
        {rows.length === 0 ? <Empty>Chưa có nhà cung cấp.</Empty> : (
          <table className="table">
            <thead><tr><th>Mã</th><th>Nhà cung cấp</th><th>Điện thoại</th><th className="num">Công nợ</th><th></th></tr></thead>
            <tbody>
              {rows.map((c) => (
                <tr key={c.id} className={c.active ? "" : "opacity-50"}>
                  <td className="text-slate-500">{c.code}</td>
                  <td><Link href={`/nha-cung-cap/${c.id}`} className="font-medium text-brand-600 hover:underline">{c.name}</Link></td>
                  <td>{c.phone}</td>
                  <td className={`num font-medium ${c.debt > 0 ? "text-amber-600" : ""}`}>{money(c.debt)}</td>
                  <td className="text-right"><SupplierForm s={c} isAdmin={isAdmin} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </>
  );
}
