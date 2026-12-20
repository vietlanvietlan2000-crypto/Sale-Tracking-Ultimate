import { Plus } from "lucide-react";
import Link from "next/link";
import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db";
import { dateVN, dayRange, num } from "@/lib/format";
import { getI18n } from "@/lib/i18n-server";
import { rangeParams } from "@/lib/options";
import { indexOf, search } from "@/lib/search";
import { salePayments, remainingOf, sumPaid } from "@/lib/services";
import { DateFilter, Empty, PageHeader, Pager, PayBadge, Stat, StatusBadge } from "@/components/ui";

const PER = 50;

export default async function SalesPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const { t, money } = await getI18n();
  const sp = await searchParams;
  const { from, to, q, page, one } = rangeParams(sp);
  const status = one("status");
  const scope: Prisma.SaleWhereInput = {
    date: dayRange(from, to),
    ...(status === "CANCELLED" ? { status: "CANCELLED" } : status === "all" ? {} : { status: "COMPLETED" }),
  };
  // Tìm không dấu thì database không làm được, nên lọc các đơn trong khoảng ngày ngay tại đây
  const ids = q && search(indexOf(await prisma.sale.findMany({ where: scope, select: { id: true, code: true, guestName: true, customer: { select: { name: true, phone: true } } } }), (s) => ({ name: `${s.customer?.name ?? ""} ${s.guestName}`, codes: [s.code, s.customer?.phone] })), q, { guess: false }).items.map((s) => s.id);
  const where: Prisma.SaleWhereInput = ids ? { ...scope, id: { in: ids } } : scope;
  const [rows, count, agg] = await Promise.all([
    prisma.sale.findMany({ where, include: { customer: true, _count: { select: { items: true } } }, orderBy: [{ date: "desc" }, { code: "desc" }], skip: (page - 1) * PER, take: PER }),
    prisma.sale.count({ where }),
    prisma.sale.aggregate({ where: { ...where, status: "COMPLETED" }, _sum: { total: true, discount: true } }),
  ]);
  const payments = await salePayments(rows.map((r) => r.id));
  const paid = new Map(rows.map((r) => [r.id, sumPaid(payments.get(r.id))]));
  return (
    <>
      <PageHeader title={t("Đơn bán hàng")} subtitle={t("{n} đơn", { n: count })}>
        <Link href="/ban-hang/moi" className="btn btn-primary"><Plus />{t("Tạo đơn bán")}</Link>
      </PageHeader>
      <DateFilter
        from={from}
        to={to}
        q={q}
        placeholder={t("Mã đơn, tên hoặc SĐT khách")}
        extra={
          <div>
            <label className="label">{t("Trạng thái")}</label>
            <select name="status" defaultValue={status} className="input">
              <option value="">{t("Đơn hiệu lực")}</option>
              <option value="CANCELLED">{t("Đã hủy")}</option>
              <option value="all">{t("Tất cả")}</option>
            </select>
          </div>
        }
      />
      <div className="stats lg:grid-cols-3">
        <Stat label={t("Doanh thu")} value={money(agg._sum.total)} />
        <Stat label={t("Chiết khấu")} value={money(agg._sum.discount)} />
        <Stat label={t("Số đơn")} value={String(count)} />
      </div>
      <div className="card overflow-x-auto">
        {rows.length === 0 ? (
          <Empty>{t("Chưa có đơn bán nào trong khoảng thời gian này.")}</Empty>
        ) : (
          <table className="table stack table-hover">
            <thead>
              <tr><th>{t("Mã đơn")}</th><th>{t("Ngày")}</th><th>{t("Khách hàng")}</th><th className="num">{t("Tổng tiền")}</th><th className="num">{t("Đã thu")}</th><th>{t("Thanh toán")}</th><th>{t("Trạng thái")}</th></tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.id}>
                  <td data-label={t("Mã đơn")} className="whitespace-nowrap max-sm:order-1"><Link href={`/ban-hang/${r.id}`} className="link">{r.code}</Link></td>
                  <td data-label={t("Ngày")} className="max-sm:order-5">{dateVN(r.date)}</td>
                  <td className="max-sm:order-3" data-label={t("Khách hàng")}>{r.customer?.name ?? (r.guestName || <span className="text-muted">{t("Khách lẻ")}</span>)}</td>
                  <td className="num font-medium max-sm:order-2" data-label={t("Tổng tiền")}>{money(r.total)}</td>
                  <td className="num max-sm:order-6" data-label={t("Đã thu")}>{money(paid.get(r.id) ?? 0)}</td>
                  <td className="hide-sm">{r.status === "COMPLETED" && <PayBadge total={num(r.total)} paid={paid.get(r.id) ?? 0} />}</td>
                  <td className="max-sm:order-4 max-sm:self-center"><StatusBadge status={r.status} remaining={remainingOf(r.total, payments.get(r.id))} /></td>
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
