import Link from "next/link";
import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db";
import { getUser } from "@/lib/auth";
import { dateVN, dayRange, isoDay, methodLabel, money, num, parseDay } from "@/lib/format";
import { rangeParams } from "@/lib/options";
import { getSettings } from "@/lib/services";
import ActionButton from "@/components/ActionButton";
import CashForm from "@/components/CashForm";
import { DateFilter, Empty, PageHeader, Pager, Stat } from "@/components/ui";
import { deleteCashEntry } from "../actions";

const PER = 100;

export default async function CashBookPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const sp = await searchParams;
  const { from, to, q, page, one } = rangeParams(sp);
  const method = one("method");
  const type = one("type");
  const base: Prisma.CashEntryWhereInput = method === "CASH" || method === "BANK" ? { method } : {};
  const where: Prisma.CashEntryWhereInput = {
    ...base,
    date: dayRange(from, to),
    ...(type === "IN" || type === "OUT" ? { type } : {}),
    ...(q ? { OR: [{ code: { contains: q, mode: "insensitive" } }, { note: { contains: q, mode: "insensitive" } }, { category: { contains: q, mode: "insensitive" } }, { customer: { name: { contains: q, mode: "insensitive" } } }, { supplier: { name: { contains: q, mode: "insensitive" } } }] } : {}),
  };
  const [rows, count, before, period, settings, customers, suppliers, user] = await Promise.all([
    prisma.cashEntry.findMany({ where, include: { customer: true, supplier: true, sale: { select: { code: true } }, purchase: { select: { code: true } } }, orderBy: [{ date: "desc" }, { createdAt: "desc" }], skip: (page - 1) * PER, take: PER }),
    prisma.cashEntry.count({ where }),
    prisma.cashEntry.groupBy({ by: ["type"], where: { ...base, date: { lt: parseDay(from) } }, _sum: { amount: true } }),
    prisma.cashEntry.groupBy({ by: ["type"], where: { ...base, date: dayRange(from, to) }, _sum: { amount: true } }),
    getSettings(),
    prisma.customer.findMany({ where: { active: true }, select: { id: true, name: true, code: true }, orderBy: { name: "asc" } }),
    prisma.supplier.findMany({ where: { active: true }, select: { id: true, name: true, code: true }, orderBy: { name: "asc" } }),
    getUser(),
  ]);
  const sum = (g: typeof before, t: "IN" | "OUT") => num(g.find((x) => x.type === t)?._sum.amount);
  const opening = sum(before, "IN") - sum(before, "OUT");
  const totalIn = sum(period, "IN");
  const totalOut = sum(period, "OUT");
  const today = isoDay();
  return (
    <>
      <PageHeader title="Sổ quỹ" subtitle="Mọi khoản thu, chi: tiền bán hàng, thu nợ, nhập hàng, chi phí…">
        <CashForm type="IN" today={today} categories={["Thu nợ khách", "NCC hoàn tiền", ...settings.incomeCategories]} customers={customers} suppliers={suppliers} />
        <CashForm type="OUT" today={today} categories={[...settings.expenseCategories, "Trả nợ NCC", "Trả lại khách"]} customers={customers} suppliers={suppliers} />
      </PageHeader>
      <DateFilter
        from={from}
        to={to}
        q={q}
        placeholder="Mã phiếu, nội dung, đối tượng"
        extra={
          <>
            <div>
              <label className="label">Quỹ</label>
              <select name="method" defaultValue={method} className="input">
                <option value="">Tất cả</option><option value="CASH">Tiền mặt</option><option value="BANK">Ngân hàng</option>
              </select>
            </div>
            <div>
              <label className="label">Loại</label>
              <select name="type" defaultValue={type} className="input">
                <option value="">Thu & chi</option><option value="IN">Chỉ thu</option><option value="OUT">Chỉ chi</option>
              </select>
            </div>
          </>
        }
      />
      <div className="mb-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="Tồn đầu kỳ" value={money(opening)} />
        <Stat label="Tổng thu" value={money(totalIn)} tone="good" />
        <Stat label="Tổng chi" value={money(totalOut)} tone="bad" />
        <Stat label="Tồn cuối kỳ" value={money(opening + totalIn - totalOut)} />
      </div>
      <div className="card overflow-x-auto">
        {rows.length === 0 ? (
          <Empty>Chưa có phiếu thu/chi nào trong khoảng này.</Empty>
        ) : (
          <table className="table">
            <thead><tr><th>Mã phiếu</th><th>Ngày</th><th>Loại</th><th>Đối tượng</th><th>Nội dung</th><th>Quỹ</th><th className="num">Thu</th><th className="num">Chi</th><th></th></tr></thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.id}>
                  <td className="whitespace-nowrap font-medium">{r.code}</td>
                  <td>{dateVN(r.date)}</td>
                  <td>{r.category}</td>
                  <td>
                    {r.customer && <Link className="text-brand-600 hover:underline" href={`/khach-hang/${r.customer.id}`}>{r.customer.name}</Link>}
                    {r.supplier && <Link className="text-brand-600 hover:underline" href={`/nha-cung-cap/${r.supplier.id}`}>{r.supplier.name}</Link>}
                  </td>
                  <td className="max-w-64">
                    {r.sale && <Link className="text-brand-600 hover:underline" href={`/ban-hang/${r.saleId}`}>{r.sale.code}</Link>}
                    {r.purchase && <Link className="text-brand-600 hover:underline" href={`/mua-hang/${r.purchaseId}`}>{r.purchase.code}</Link>}
                    {!r.sale && !r.purchase && <span className="text-slate-600">{r.note}</span>}
                  </td>
                  <td>{methodLabel[r.method]}</td>
                  <td className="num text-emerald-700">{r.type === "IN" ? money(r.amount) : ""}</td>
                  <td className="num text-red-600">{r.type === "OUT" ? money(r.amount) : ""}</td>
                  <td>
                    {user?.role === "ADMIN" && !r.saleId && !r.purchaseId && (
                      <ActionButton action={deleteCashEntry.bind(null, r.id)} confirm={`Xóa phiếu ${r.code}?`}>Xóa</ActionButton>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
        <Pager page={page} pages={Math.ceil(count / PER)} base="/so-quy" params={{ from, to, q, method, type }} />
      </div>
    </>
  );
}
