import Link from "next/link";
import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db";
import { getUser } from "@/lib/auth";
import { CARRIER_PAY, CARRIER_REFUND, dateVN, dayRange, isOrderEntry, isoDay, methodLabel, num, parseDay } from "@/lib/format";
import { getI18n } from "@/lib/i18n-server";
import { carrierOptions, rangeParams } from "@/lib/options";
import { getSettings } from "@/lib/services";
import ActionButton from "@/components/ActionButton";
import CashForm from "@/components/CashForm";
import { DateFilter, Empty, PageHeader, Pager, Stat } from "@/components/ui";
import { deleteCashEntry } from "../actions";

const PER = 100;

export default async function CashBookPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const { t, tr, money } = await getI18n();
  const sp = await searchParams;
  const { from, to, q, page, one } = rangeParams(sp);
  const method = one("method");
  const type = one("type");
  const base: Prisma.CashEntryWhereInput = method === "CASH" || method === "BANK" ? { method } : {};
  const where: Prisma.CashEntryWhereInput = {
    ...base,
    date: dayRange(from, to),
    ...(type === "IN" || type === "OUT" ? { type } : {}),
    ...(q ? { OR: [{ code: { contains: q, mode: "insensitive" } }, { note: { contains: q, mode: "insensitive" } }, { category: { contains: q, mode: "insensitive" } }, { customer: { name: { contains: q, mode: "insensitive" } } }, { supplier: { name: { contains: q, mode: "insensitive" } } }, { carrier: { name: { contains: q, mode: "insensitive" } } }] } : {}),
  };
  const [rows, count, before, period, settings, customers, suppliers, carriers, user] = await Promise.all([
    prisma.cashEntry.findMany({ where, include: { customer: true, supplier: true, carrier: true, sale: { select: { code: true } }, purchase: { select: { code: true } } }, orderBy: [{ date: "desc" }, { createdAt: "desc" }], skip: (page - 1) * PER, take: PER }),
    prisma.cashEntry.count({ where }),
    prisma.cashEntry.groupBy({ by: ["type"], where: { ...base, date: { lt: parseDay(from) } }, _sum: { amount: true } }),
    prisma.cashEntry.groupBy({ by: ["type"], where: { ...base, date: dayRange(from, to) }, _sum: { amount: true } }),
    getSettings(),
    prisma.customer.findMany({ where: { active: true }, select: { id: true, name: true, code: true }, orderBy: { name: "asc" } }),
    prisma.supplier.findMany({ where: { active: true }, select: { id: true, name: true, code: true }, orderBy: { name: "asc" } }),
    carrierOptions(),
    getUser(),
  ]);
  const sum = (g: typeof before, t: "IN" | "OUT") => num(g.find((x) => x.type === t)?._sum.amount);
  const opening = sum(before, "IN") - sum(before, "OUT");
  const totalIn = sum(period, "IN");
  const totalOut = sum(period, "OUT");
  const today = isoDay();
  return (
    <>
      <PageHeader title={t("Sổ quỹ")} subtitle={t("Mọi khoản thu, chi: tiền bán hàng, thu nợ, nhập hàng, chi phí…")}>
        <CashForm type="IN" today={today} categories={["Thu nợ khách", "NCC hoàn tiền", CARRIER_REFUND, ...settings.incomeCategories]} customers={customers} suppliers={suppliers} carriers={carriers} />
        <CashForm type="OUT" today={today} categories={[...settings.expenseCategories, "Trả nợ NCC", CARRIER_PAY, "Trả lại khách"]} customers={customers} suppliers={suppliers} carriers={carriers} />
      </PageHeader>
      <DateFilter
        from={from}
        to={to}
        q={q}
        placeholder={t("Mã phiếu, nội dung, đối tượng")}
        extra={
          <>
            <div>
              <label className="label">{t("Quỹ")}</label>
              <select name="method" defaultValue={method} className="input">
                <option value="">{t("Tất cả")}</option><option value="CASH">{t("Tiền mặt")}</option><option value="BANK">{t("Ngân hàng")}</option>
              </select>
            </div>
            <div>
              <label className="label">{t("Loại")}</label>
              <select name="type" defaultValue={type} className="input">
                <option value="">{t("Thu & chi")}</option><option value="IN">{t("Chỉ thu")}</option><option value="OUT">{t("Chỉ chi")}</option>
              </select>
            </div>
          </>
        }
      />
      <div className="stats lg:grid-cols-4">
        <Stat label={t("Tồn đầu kỳ")} value={money(opening)} />
        <Stat label={t("Tổng thu")} value={money(totalIn)} tone="good" />
        <Stat label={t("Tổng chi")} value={money(totalOut)} tone="bad" />
        <Stat label={t("Tồn cuối kỳ")} value={money(opening + totalIn - totalOut)} />
      </div>
      <div className="card overflow-x-auto">
        {rows.length === 0 ? (
          <Empty>{t("Chưa có phiếu thu/chi nào trong khoảng này.")}</Empty>
        ) : (
          <table className="table stack table-hover">
            <thead><tr><th>{t("Mã phiếu")}</th><th>{t("Ngày")}</th><th>{t("Loại")}</th><th>{t("Đối tượng")}</th><th>{t("Nội dung")}</th><th>{t("Quỹ")}</th><th className="num">{t("Thu")}</th><th className="num">{t("Chi")}</th><th></th></tr></thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.id}>
                  <td data-label={t("Mã phiếu")} className="whitespace-nowrap font-medium">{r.code}</td>
                  <td data-label={t("Ngày")}>{dateVN(r.date)}</td>
                  <td data-label={t("Loại")}>{tr(r.category)}</td>
                  <td className="wide">
                    {r.customer && <Link className="link" href={`/khach-hang/${r.customer.id}`}>{r.customer.name}</Link>}
                    {r.supplier && <Link className="link" href={`/nha-cung-cap/${r.supplier.id}`}>{r.supplier.name}</Link>}
                    {r.carrier && <Link className="link" href={`/van-chuyen/${r.carrier.id}`}>{r.carrier.name}</Link>}
                  </td>
                  <td className="wide max-w-64">
                    {r.sale && <Link className="link" href={`/ban-hang/${r.saleId}`}>{r.sale.code}</Link>}
                    {r.purchase && <Link className="link" href={`/mua-hang/${r.purchaseId}`}>{r.purchase.code}</Link>}
                    {!r.sale && !r.purchase && r.note}
                  </td>
                  <td data-label={t("Quỹ")}>{tr(methodLabel[r.method])}</td>
                  <td data-label={t("Thu")} className="num font-medium text-good">{r.type === "IN" ? money(r.amount) : ""}</td>
                  <td data-label={t("Chi")} className="num font-medium text-bad">{r.type === "OUT" ? money(r.amount) : ""}</td>
                  <td className="wide">
                    {user?.role === "ADMIN" && !isOrderEntry(r) && (
                      <ActionButton action={deleteCashEntry.bind(null, r.id)} confirm={t("Xóa phiếu {code}?", { code: r.code })}>{t("Xóa")}</ActionButton>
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
