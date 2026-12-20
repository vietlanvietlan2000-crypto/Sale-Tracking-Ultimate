import { ArrowLeft, HandCoins } from "lucide-react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { dateVN, isoDay, fundText, num } from "@/lib/format";
import { getI18n } from "@/lib/i18n-server";
import { bankAccountOptions } from "@/lib/options";
import { supplierDebts } from "@/lib/services";
import CashForm from "@/components/CashForm";
import { SupplierForm } from "@/components/EntityForms";
import { PageHeader, Stat } from "@/components/ui";

export default async function SupplierDetail({ params }: { params: Promise<{ id: string }> }) {
  const isAdmin = (await requireUser()).role === "ADMIN";
  const { t, tr, money } = await getI18n();
  const { id } = await params;
  const s = await prisma.supplier.findUnique({
    where: { id },
    include: { purchases: { where: { status: "COMPLETED" }, orderBy: { date: "asc" } }, cashEntries: { orderBy: { date: "asc" }, include: { bankAccount: { select: { name: true } } } } },
  });
  if (!s) notFound();
  const [debts, accounts] = await Promise.all([supplierDebts([id]), bankAccountOptions()]);
  const debt = debts.get(id) ?? 0;
  type Row = { date: Date; at: Date; label: React.ReactNode; inc: number; dec: number };
  const rows: Row[] = [
    ...s.purchases.map((p) => ({ date: p.date, at: p.createdAt, label: <Link href={`/mua-hang/${p.id}`} className="link">{t("Đơn mua")} {p.code}</Link>, inc: num(p.total), dec: 0 })),
    ...s.cashEntries.map((e) => ({
      date: e.date,
      at: e.createdAt,
      label: <span>{e.code}, {tr(e.category).toLowerCase()}, {fundText(e, tr)}{e.note ? ` (${e.note})` : ""}</span>,
      inc: e.type === "IN" ? num(e.amount) : 0,
      dec: e.type === "OUT" ? num(e.amount) : 0,
    })),
  ].sort((a, b) => a.date.getTime() - b.date.getTime() || a.at.getTime() - b.at.getTime());
  let bal = num(s.openingDebt);
  const total = s.purchases.reduce((t, x) => t + num(x.total), 0);
  const plain = { ...s, openingDebt: num(s.openingDebt) };
  return (
    <>
      <PageHeader title={s.name} subtitle={[s.code, s.phone, s.taxCode && `${t("MST")} ${s.taxCode}`].filter(Boolean).join(", ")}>
        <Link href="/nha-cung-cap" className="btn"><ArrowLeft />{t("Danh sách")}</Link>
        <SupplierForm s={plain} isAdmin={isAdmin} />
        <CashForm accounts={accounts} type="OUT" today={isoDay()} categories={["Trả nợ NCC"]} fixedSupplier={s} defaultCategory="Trả nợ NCC" defaultAmount={Math.max(debt, 0)} trigger={<><HandCoins />{t("Trả nợ NCC")}</>} triggerClass="btn btn-primary" />
      </PageHeader>
      <div className="stats lg:grid-cols-3">
        <Stat label={t("Mình còn nợ NCC")} value={money(debt)} tone={debt > 0 ? "warn" : "good"} />
        <Stat label={t("Tổng nhập hàng")} value={money(total)} />
        <Stat label={t("Số đơn mua")} value={String(s.purchases.length)} />
      </div>
      <div className="card overflow-x-auto">
        <div className="border-b border-line card-title px-4 py-4">{t("Sổ chi tiết công nợ phải trả")}</div>
        <table className="table stack table-hover">
          <thead><tr><th>{t("Ngày")}</th><th>{t("Diễn giải")}</th><th className="num">{t("Phát sinh nợ")}</th><th className="num">{t("Đã trả")}</th><th className="num">{t("Còn nợ")}</th></tr></thead>
          <tbody>
            <tr><td></td><td className="text-muted">{t("Nợ đầu kỳ")}</td><td></td><td></td><td className="num">{money(bal)}</td></tr>
            {rows.map((r, i) => {
              bal += r.inc - r.dec;
              return (
                <tr key={i}>
                  <td data-label={t("Ngày")}>{dateVN(r.date)}</td><td className="wide max-sm:order-first">{r.label}</td>
                  <td data-label={t("Phát sinh nợ")} className="num">{r.inc ? money(r.inc) : ""}</td>
                  <td data-label={t("Đã trả")} className="num text-good">{r.dec ? money(r.dec) : ""}</td>
                  <td data-label={t("Còn nợ")} className="num font-medium">{money(bal)}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </>
  );
}
