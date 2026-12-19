import Link from "next/link";
import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db";
import { dateVN, dayRange, money, num } from "@/lib/format";
import { rangeParams } from "@/lib/options";
import { purchasePaidMap } from "@/lib/services";
import { DateFilter, Empty, PageHeader, Pager, PayBadge, Stat, StatusBadge } from "@/components/ui";

const PER = 50;

export default async function PurchasesPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const sp = await searchParams;
  const { from, to, q, page, one } = rangeParams(sp);
  const status = one("status");
  const where: Prisma.PurchaseWhereInput = {
    date: dayRange(from, to),
    ...(status === "CANCELLED" ? { status: "CANCELLED" } : status === "all" ? {} : { status: "COMPLETED" }),
    ...(q ? { OR: [{ code: { contains: q, mode: "insensitive" } }, { supplier: { name: { contains: q, mode: "insensitive" } } }, { supplier: { phone: { contains: q } } }] } : {}),
  };
  const [rows, count, agg] = await Promise.all([
    prisma.purchase.findMany({ where, include: { supplier: true, _count: { select: { items: true } } }, orderBy: [{ date: "desc" }, { code: "desc" }], skip: (page - 1) * PER, take: PER }),
    prisma.purchase.count({ where }),
    prisma.purchase.aggregate({ where: { ...where, status: "COMPLETED" }, _sum: { total: true } }),
  ]);
  const paid = await purchasePaidMap(rows.map((r) => r.id));
  return (
    <>
      <PageHeader title="Đơn mua hàng" subtitle={`${count} đơn`}>
        <Link href="/mua-hang/moi" className="btn btn-primary">+ Tạo đơn mua</Link>
      </PageHeader>
      <DateFilter
        from={from}
        to={to}
        q={q}
        placeholder="Mã đơn, tên hoặc SĐT NCC"
        extra={
          <div>
            <label className="label">Trạng thái</label>
            <select name="status" defaultValue={status} className="input">
              <option value="">Hoàn thành</option>
              <option value="CANCELLED">Đã hủy</option>
              <option value="all">Tất cả</option>
            </select>
          </div>
        }
      />
      <div className="mb-4 grid grid-cols-2 gap-3">
        <Stat label="Tổng tiền nhập" value={money(agg._sum.total)} />
        <Stat label="Số đơn" value={String(count)} />
      </div>
      <div className="card overflow-x-auto">
        {rows.length === 0 ? (
          <Empty>Chưa có đơn mua nào trong khoảng thời gian này.</Empty>
        ) : (
          <table className="table">
            <thead>
              <tr><th>Mã đơn</th><th>Ngày</th><th>Nhà cung cấp</th><th className="num">Tổng tiền</th><th className="num">Đã trả</th><th>Thanh toán</th><th>Trạng thái</th></tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.id} className="hover:bg-slate-50">
                  <td><Link href={`/mua-hang/${r.id}`} className="font-medium text-brand-600 hover:underline">{r.code}</Link></td>
                  <td>{dateVN(r.date)}</td>
                  <td>{r.supplier?.name ?? <span className="text-slate-400">—</span>}</td>
                  <td className="num font-medium">{money(r.total)}</td>
                  <td className="num">{money(paid.get(r.id) ?? 0)}</td>
                  <td>{r.status === "COMPLETED" && <PayBadge total={num(r.total)} paid={paid.get(r.id) ?? 0} />}</td>
                  <td><StatusBadge status={r.status} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
        <Pager page={page} pages={Math.ceil(count / PER)} base="/mua-hang" params={{ from, to, q, status }} />
      </div>
    </>
  );
}
