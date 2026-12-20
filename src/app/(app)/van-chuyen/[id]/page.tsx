import { ArrowLeft, HandCoins } from "lucide-react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { CARRIER_PAY, dateVN, isoDay, fundText, num } from "@/lib/format";
import { getI18n } from "@/lib/i18n-server";
import { bankAccountOptions } from "@/lib/options";
import { carrierDebts, liveShipment } from "@/lib/services";
import CashForm from "@/components/CashForm";
import { CarrierForm } from "@/components/EntityForms";
import { PageHeader, Stat } from "@/components/ui";

export default async function CarrierDetail({ params }: { params: Promise<{ id: string }> }) {
  const isAdmin = (await requireUser()).role === "ADMIN";
  const { t, tr, money } = await getI18n();
  const { id } = await params;
  const c = await prisma.carrier.findUnique({
    where: { id },
    include: {
      shipments: { where: liveShipment(), include: { sale: { select: { id: true, code: true, date: true } }, purchase: { select: { id: true, code: true, date: true } } } },
      cashEntries: { include: { bankAccount: { select: { name: true } } } },
    },
  });
  if (!c) notFound();
  const [debts, accounts] = await Promise.all([carrierDebts([id]), bankAccountOptions()]);
  const debt = debts.get(id) ?? 0;
  const rows = [
    ...c.shipments.map((s) => {
      const order = (s.sale ?? s.purchase)!;
      return {
        id: s.id,
        date: order.date,
        at: s.createdAt,
        label: <>{t("Phí vận chuyển")}, <Link href={`/${s.sale ? "ban-hang" : "mua-hang"}/${order.id}`} className="link">{t(s.sale ? "Đơn bán" : "Đơn mua")} {order.code}</Link></>,
        inc: num(s.fee),
        dec: 0,
      };
    }),
    ...c.cashEntries.map((e) => ({
      id: e.id,
      date: e.date,
      at: e.createdAt,
      label: <>{e.code}, {tr(e.category).toLowerCase()}, {fundText(e, tr)}{e.note ? ` (${e.note})` : ""}</>,
      inc: e.type === "IN" ? num(e.amount) : 0,
      dec: e.type === "OUT" ? num(e.amount) : 0,
    })),
  ].sort((a, b) => a.date.getTime() - b.date.getTime() || a.at.getTime() - b.at.getTime());
  let bal = num(c.openingDebt);
  const orders = new Set(c.shipments.map((s) => s.saleId ?? s.purchaseId)).size;
  return (
    <>
      <PageHeader title={c.name} subtitle={[c.code, c.contact, c.phone, c.address].filter(Boolean).join(", ")}>
        <Link href="/van-chuyen" className="btn"><ArrowLeft />{t("Danh sách")}</Link>
        {isAdmin && <CarrierForm c={{ id: c.id, code: c.code, name: c.name, contact: c.contact, phone: c.phone, address: c.address, note: c.note, active: c.active, openingDebt: num(c.openingDebt) }} />}
        <CashForm accounts={accounts} key={debt} type="OUT" today={isoDay()} categories={[CARRIER_PAY]} fixedCarrier={{ id: c.id, name: c.name, code: c.code }} defaultCategory={CARRIER_PAY} defaultAmount={Math.max(debt, 0)} trigger={<><HandCoins />{t("Trả phí vận chuyển")}</>} triggerClass="btn btn-primary" />
      </PageHeader>
      <div className="stats lg:grid-cols-3">
        <Stat label={t("Mình còn nợ")} value={money(debt)} tone={debt > 0 ? "warn" : "good"} hint={debt < 0 ? t("Đã trả dư, đối tác cần hoàn lại") : undefined} />
        <Stat label={t("Tổng phí vận chuyển")} value={money(c.shipments.reduce((sum, s) => sum + num(s.fee), 0))} />
        <Stat label={t("Số đơn đã giao")} value={String(orders)} />
      </div>
      <div className="card overflow-x-auto">
        <div className="border-b border-line card-title px-4 py-4">{t("Sổ chi tiết công nợ phải trả")}</div>
        <table className="table stack table-hover">
          <thead><tr><th>{t("Ngày")}</th><th>{t("Diễn giải")}</th><th className="num">{t("Phát sinh nợ")}</th><th className="num">{t("Đã trả")}</th><th className="num">{t("Còn nợ")}</th></tr></thead>
          <tbody>
            <tr><td></td><td className="text-muted">{t("Nợ đầu kỳ")}</td><td></td><td></td><td className="num">{money(bal)}</td></tr>
            {rows.map((r) => {
              bal += r.inc - r.dec;
              return (
                <tr key={r.id}>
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
