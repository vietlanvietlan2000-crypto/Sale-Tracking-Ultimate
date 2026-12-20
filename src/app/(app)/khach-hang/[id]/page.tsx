import { ArrowLeft, HandCoins } from "lucide-react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { dateVN, isoDay, fundText, num } from "@/lib/format";
import { getI18n } from "@/lib/i18n-server";
import { bankAccountOptions } from "@/lib/options";
import { customerDebts } from "@/lib/services";
import CashForm from "@/components/CashForm";
import { CustomerForm } from "@/components/EntityForms";
import { PageHeader, Stat } from "@/components/ui";

export default async function CustomerDetail({ params }: { params: Promise<{ id: string }> }) {
  const isAdmin = (await requireUser()).role === "ADMIN";
  const { t, tr, money } = await getI18n();
  const { id } = await params;
  const c = await prisma.customer.findUnique({
    where: { id },
    include: { sales: { where: { status: "COMPLETED" }, orderBy: { date: "asc" } }, cashEntries: { orderBy: { date: "asc" }, include: { bankAccount: { select: { name: true } } } } },
  });
  if (!c) notFound();
  const [debts, accounts] = await Promise.all([customerDebts([id]), bankAccountOptions()]);
  const debt = debts.get(id) ?? 0;

  type Row = { date: Date; at: Date; label: React.ReactNode; inc: number; dec: number };
  const rows: Row[] = [
    ...c.sales.map((s) => ({ date: s.date, at: s.createdAt, label: <Link href={`/ban-hang/${s.id}`} className="link">{t("Đơn bán")} {s.code}</Link>, inc: num(s.total), dec: 0 })),
    ...c.cashEntries.map((e) => ({
      date: e.date,
      at: e.createdAt,
      label: <span>{e.code}, {tr(e.category).toLowerCase()}, {fundText(e, tr)}{e.note ? ` (${e.note})` : ""}</span>,
      inc: e.type === "OUT" ? num(e.amount) : 0,
      dec: e.type === "IN" ? num(e.amount) : 0,
    })),
  ].sort((a, b) => a.date.getTime() - b.date.getTime() || a.at.getTime() - b.at.getTime());
  let bal = num(c.openingDebt);
  const totalSales = c.sales.reduce((s, x) => s + num(x.total), 0);
  const plain = { ...c, creditLimit: num(c.creditLimit), openingDebt: num(c.openingDebt) };

  return (
    <>
      <PageHeader title={c.name} subtitle={[c.code, c.phone, c.address].filter(Boolean).join(", ")}>
        <Link href="/khach-hang" className="btn"><ArrowLeft />{t("Danh sách")}</Link>
        <CustomerForm c={plain} isAdmin={isAdmin} />
        <CashForm accounts={accounts} type="IN" today={isoDay()} categories={["Thu nợ khách"]} fixedCustomer={c} defaultCategory="Thu nợ khách" defaultAmount={Math.max(debt, 0)} trigger={<><HandCoins />{t("Thu nợ")}</>} triggerClass="btn btn-primary" />
      </PageHeader>
      <div className="stats lg:grid-cols-3">
        <Stat label={t("Công nợ hiện tại")} value={money(debt)} tone={debt > 0 ? "warn" : "good"} hint={num(c.creditLimit) ? t("Hạn mức {money}", { money: money(c.creditLimit) }) : undefined} />
        <Stat label={t("Tổng mua hàng")} value={money(totalSales)} />
        <Stat label={t("Số đơn")} value={String(c.sales.length)} />
      </div>
      <div className="card overflow-x-auto">
        <div className="border-b border-line card-title px-4 py-4">{t("Sổ chi tiết công nợ")}</div>
        <table className="table stack table-hover">
          <thead><tr><th>{t("Ngày")}</th><th>{t("Diễn giải")}</th><th className="num">{t("Phát sinh nợ")}</th><th className="num">{t("Đã trả")}</th><th className="num">{t("Còn nợ")}</th></tr></thead>
          <tbody>
            <tr><td></td><td className="text-muted">{t("Nợ đầu kỳ")}</td><td></td><td></td><td className="num">{money(bal)}</td></tr>
            {rows.map((r, i) => {
              bal += r.inc - r.dec;
              return (
                <tr key={i}>
                  <td data-label={t("Ngày")}>{dateVN(r.date)}</td>
                  <td className="wide max-sm:order-first">{r.label}</td>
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
