import Link from "next/link";
import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db";
import { dateVN, dayRange, money, num } from "@/lib/format";
import { rangeParams } from "@/lib/options";
import { salePaidMap } from "@/lib/services";
import { DateFilter, Empty, PageHeader, Pager, PayBadge, Stat, StatusBadge } from "@/components/ui";

const PER = 50;

export default async function SalesPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const sp = await searchParams;
  const { from, to, q, page, one } = rangeParams(sp);
  const status = one("status");
  const where: Prisma.SaleWhereInput = {
    date: dayRange(from, to),
    ...(status === "CANCELLED" ? { status: "CANCELLED" } : status === "all" ? {} : { status: "COMPLETED" }),
    ...(q ? { OR: [{ code: { contains: q, mode: "insensitive" } }, { guestName: { contains: q, mode: "insensitive" } }, { customer: { name: { contains: q, mode: "insensitive" } } }, { customer: { phone: { contains: q } } }] } : {}),
  };
  const [rows, count, agg] = await Promise.all([
    prisma.sale.findMany({ where, include: { customer: true, _count: { select: { items: true } } }, orderBy: [{ date: "desc" }, { code: "desc" }], skip: (page - 1) * PER, take: PER }),
    prisma.sale.count({ where }),
    prisma.sale.aggregate({ where: { ...where, status: "COMPLETED" }, _sum: { total: true, discount: true } }),
  ]);
  const paid = await salePaidMap(rows.map((r) => r.id));
  return (
    <>
      <PageHeader title="Đơn bán hàng" subtitle={`${count} đơn`}>
        <Link href="/ban-hang/moi" className="btn btn-primary">+ Tạo đơn bán</Link>
      </PageHeader>
      <DateFilter
        from={from}
        to={to}
        q={q}
        placeholder="Mã đơn, tên hoặc SĐT khách"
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
      <div className="mb-4 grid grid-cols-2 gap-3 sm:grid-cols-3">
        <Stat label="Doanh thu" value={money(agg._sum.total)} />
        <Stat label="Chiết khấu" value={money(agg._sum.discount)} />
        <Stat label="Số đơn" value={String(count)} />
      </div>
      <div className="card overflow-x-auto">
        {rows.length === 0 ? (
          <Empty>Chưa có đơn bán nào trong khoảng thời gian này.</Empty>
        ) : (
          <table className="table">
            <thead>
              <tr><th>Mã đơn</th><th>Ngày</th><th>Khách hàng</th><th className="num">Tổng tiền</th><th className="num">Đã thu</th><th>Thanh toán</th><th>Trạng thái</th></tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.id} className="hover:bg-slate-50">
                  <td><Link href={`/ban-hang/${r.id}`} className="font-medium text-brand-600 hover:underline">{r.code}</Link></td>
                  <td>{dateVN(r.date)}</td>
                  <td>{r.customer?.name ?? (r.guestName || <span className="text-slate-400">Khách lẻ</span>)}</td>
                  <td className="num font-medium">{money(r.total)}</td>
                  <td className="num">{money(paid.get(r.id) ?? 0)}</td>
                  <td>{r.status === "COMPLETED" && <PayBadge total={num(r.total)} paid={paid.get(r.id) ?? 0} />}</td>
                  <td><StatusBadge status={r.status} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
        <Pager page={page} pages={Math.ceil(count / PER)} base="/ban-hang" params={{ from, to, q, status }} />
      </div>
    </>
  );
}
