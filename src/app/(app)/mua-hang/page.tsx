import { Plus } from "lucide-react";
import Link from "next/link";
import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db";
import { dateVN, dayRange, num } from "@/lib/format";
import { getI18n } from "@/lib/i18n-server";
import { rangeParams } from "@/lib/options";
import { indexOf, search } from "@/lib/search";
import { purchasePayments, remainingOf, sumPaid } from "@/lib/services";
import { DateFilter, Empty, PageHeader, Pager, PayBadge, Stat, StatusBadge } from "@/components/ui";

const PER = 50;

export default async function PurchasesPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const { t, money } = await getI18n();
  const sp = await searchParams;
  const { from, to, q, page, one } = rangeParams(sp);
  const status = one("status");
  const scope: Prisma.PurchaseWhereInput = {
    date: dayRange(from, to),
    ...(status === "CANCELLED" ? { status: "CANCELLED" } : status === "all" ? {} : { status: "COMPLETED" }),
  };
  // Tìm không dấu thì database không làm được, nên lọc các đơn trong khoảng ngày ngay tại đây
  const ids = q && search(indexOf(await prisma.purchase.findMany({ where: scope, select: { id: true, code: true, supplier: { select: { name: true, phone: true } } } }), (s) => ({ name: s.supplier?.name ?? "", codes: [s.code, s.supplier?.phone] })), q, { guess: false }).items.map((s) => s.id);
  const where: Prisma.PurchaseWhereInput = ids ? { ...scope, id: { in: ids } } : scope;
  const [rows, count, agg] = await Promise.all([
    prisma.purchase.findMany({ where, include: { supplier: true, _count: { select: { items: true } } }, orderBy: [{ date: "desc" }, { code: "desc" }], skip: (page - 1) * PER, take: PER }),
    prisma.purchase.count({ where }),
    prisma.purchase.aggregate({ where: { ...where, status: "COMPLETED" }, _sum: { total: true } }),
  ]);
  const payments = await purchasePayments(rows.map((r) => r.id));
  const paid = new Map(rows.map((r) => [r.id, sumPaid(payments.get(r.id))]));
  return (
    <>
      <PageHeader title={t("Đơn mua hàng")} subtitle={t("{n} đơn", { n: count })}>
        <Link href="/mua-hang/moi" className="btn btn-primary"><Plus />{t("Tạo đơn mua")}</Link>
      </PageHeader>
      <DateFilter
        from={from}
        to={to}
        q={q}
        placeholder={t("Mã đơn, tên hoặc SĐT NCC")}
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
      <div className="stats">
        <Stat label={t("Tổng tiền nhập")} value={money(agg._sum.total)} />
        <Stat label={t("Số đơn")} value={String(count)} />
      </div>
      <div className="card overflow-x-auto">
        {rows.length === 0 ? (
          <Empty>{t("Chưa có đơn mua nào trong khoảng thời gian này.")}</Empty>
        ) : (
          <table className="table stack table-hover">
            <thead>
              <tr><th>{t("Mã đơn")}</th><th>{t("Ngày")}</th><th>{t("Nhà cung cấp")}</th><th className="num">{t("Tổng tiền")}</th><th className="num">{t("Đã trả")}</th><th>{t("Thanh toán")}</th><th>{t("Trạng thái")}</th></tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.id}>
                  <td data-label={t("Mã đơn")} className="whitespace-nowrap max-sm:order-1"><Link href={`/mua-hang/${r.id}`} className="link">{r.code}</Link></td>
                  <td data-label={t("Ngày")} className="max-sm:order-5">{dateVN(r.date)}</td>
                  <td className="max-sm:order-3" data-label={t("Nhà cung cấp")}>{r.supplier?.name ?? <span className="text-muted">—</span>}</td>
                  <td className="num font-medium max-sm:order-2" data-label={t("Tổng tiền")}>{money(r.total)}</td>
                  <td className="num max-sm:order-6" data-label={t("Đã trả")}>{money(paid.get(r.id) ?? 0)}</td>
                  <td className="hide-sm">{r.status === "COMPLETED" && <PayBadge total={num(r.total)} paid={paid.get(r.id) ?? 0} />}</td>
                  <td className="max-sm:order-4 max-sm:self-center"><StatusBadge status={r.status} remaining={remainingOf(r.total, payments.get(r.id))} /></td>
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
