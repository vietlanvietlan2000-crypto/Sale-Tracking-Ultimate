import { ArrowLeft, Truck } from "lucide-react";
import Link from "next/link";
import { notFound } from "next/navigation";
import PaymentHistory from "@/components/PaymentHistory";
import { CancelPreOrderForm, DepositForm, PreOrderEditForm } from "@/components/PreOrderForms";
import PrintButton from "@/components/PrintButton";
import { PageHeader, PreOrderBadge } from "@/components/ui";
import { requireUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { dateVN, isoDay, num } from "@/lib/format";
import { getI18n } from "@/lib/i18n-server";
import { bankAccountOptions } from "@/lib/options";
import { getSettings } from "@/lib/services";

export default async function PreOrderDetail({ params }: { params: Promise<{ id: string }> }) {
  const user = await requireUser();
  const { t, money, qty } = await getI18n();
  const { id } = await params;
  const [order, settings, accounts] = await Promise.all([
    prisma.preOrder.findUnique({
      where: { id },
      include: { customer: true, sale: { select: { id: true, code: true } }, items: { include: { product: true } }, cashEntries: { include: { bankAccount: { select: { name: true } } }, orderBy: [{ date: "asc" }, { createdAt: "asc" }] } },
    }),
    getSettings(),
    bankAccountOptions(),
  ]);
  if (!order) notFound();
  const deposits = order.cashEntries.filter((e) => e.type === "IN");
  const deposit = deposits.reduce((s, e) => s + num(e.amount), 0);
  const refunded = order.cashEntries.reduce((s, e) => s + (e.type === "OUT" ? num(e.amount) : 0), 0);
  const remaining = num(order.total) - deposit;
  const open = order.status === "OPEN";
  return (
    <>
      <PageHeader title={order.code}>
        <Link href="/dat-hang" className="btn"><ArrowLeft />{t("Danh sách")}</Link>
        <PrintButton />
        {open && (
          <>
            <PreOrderEditForm id={order.id} expectedAt={order.expectedAt ? isoDay(order.expectedAt) : ""} note={order.note} />
            {remaining > 0 && <DepositForm id={order.id} max={remaining} today={isoDay()} accounts={accounts} />}
            {user.role === "ADMIN" && <CancelPreOrderForm id={order.id} deposit={deposit} accounts={accounts} />}
            <Link href={`/ban-hang/moi?dat=${order.id}`} className="btn btn-primary"><Truck />{t("Giao hàng, tạo đơn bán")}</Link>
          </>
        )}
        {order.sale && <Link href={`/ban-hang/${order.sale.id}`} className="btn btn-primary">{t("Xem đơn bán {code}", { code: order.sale.code })}</Link>}
      </PageHeader>

      <div className="card print-area mx-auto max-w-3xl p-5 sm:p-8">
        <div className="flex flex-wrap items-start justify-between gap-4 border-b border-line pb-4">
          <div>
            <img src="/icon-lyn.png" alt="LYN authentic" className="logo-lyn mb-3 w-56 max-w-full" />
            <div className="text-xl font-bold">{settings.shopName}</div>
            {settings.shopAddress && <div className="text-sm text-muted">{settings.shopAddress}</div>}
            {settings.shopPhone && <div className="text-sm text-muted">{t("ĐT")}: {settings.shopPhone}</div>}
          </div>
          <div className="sm:text-right">
            <div className="text-xl font-bold">{t("Phiếu đặt hàng")}</div>
            <div className="text-sm">{t("Số")}: {order.code}</div>
            <div className="text-sm">{t("Ngày")}: {dateVN(order.date)}</div>
            <div className="text-sm font-semibold">{t("Dự kiến hàng về")}: {order.expectedAt ? dateVN(order.expectedAt) : t("Chưa rõ")}</div>
            <div className="no-print mt-1"><PreOrderBadge order={order} /></div>
          </div>
        </div>
        <div className="py-3 text-sm">
          <div>{t("Khách hàng")}: <b>{order.customer?.name ?? order.guestName}</b></div>
          {order.customer?.phone && <div>{t("Điện thoại")}: {order.customer.phone}</div>}
          {order.customer?.address && <div>{t("Địa chỉ")}: {order.customer.address}</div>}
        </div>
        <div className="-mx-4"><table className="table stack table-hover">
          <thead><tr><th>#</th><th>{t("Sản phẩm")}</th><th className="num">{t("SL")}</th><th className="num">{t("Đơn giá")}</th><th className="num">{t("Thành tiền")}</th></tr></thead>
          <tbody>
            {order.items.map((i, idx) => (
              <tr key={i.id}>
                <td className="hide-sm">{idx + 1}</td>
                <td className="wide font-medium">{i.product.name}{open && <div className={`no-print text-xs font-normal ${num(i.product.stock) >= num(i.quantity) ? "text-good" : "text-muted"}`}>{t("Tồn {n}", { n: `${qty(i.product.stock)} ${i.product.unit}` })}</div>}</td>
                <td className="num" data-label={t("SL")}>{qty(i.quantity)} {i.product.unit}</td>
                <td className="num" data-label={t("Đơn giá")}>{money(i.price)}</td>
                <td className="num font-medium" data-label={t("Thành tiền")}>{money(num(i.quantity) * num(i.price))}</td>
              </tr>
            ))}
          </tbody>
        </table></div>
        <div className="ml-auto mt-3 space-y-2 text-sm sm:max-w-xs">
          <div className="flex justify-between"><span>{t("Tổng tiền hàng")}</span><span>{money(order.subtotal)}</span></div>
          {num(order.discount) > 0 && <div className="flex justify-between"><span>{t("Chiết khấu")}</span><span>−{money(order.discount)}</span></div>}
          <div className="flex justify-between text-lg font-bold"><span>{t("Tổng cộng")}</span><span>{money(order.total)}</span></div>
          <div className="flex justify-between"><span>{t("Đã cọc")}</span><span>{money(deposit)}</span></div>
          {open && <div className="flex justify-between font-semibold"><span>{t("Còn lại khi giao hàng")}</span><span>{money(remaining)}</span></div>}
          {order.status === "CANCELLED" && deposit > 0 && (
            <>
              <div className="flex justify-between"><span>{t("Đã trả lại khách")}</span><span>{money(refunded)}</span></div>
              {deposit > refunded && <div className="flex justify-between"><span>{t("Cửa hàng giữ lại")}</span><span>{money(deposit - refunded)}</span></div>}
            </>
          )}
        </div>
        <PaymentHistory payments={deposits.map((entry) => ({ entry, amount: num(entry.amount) }))} title={t("Các lần đặt cọc")} />
        {order.note && <p className="mt-3 text-sm">{t("Ghi chú")}: {order.note}</p>}
        <p className="mt-6 text-center text-sm italic text-muted">{settings.invoiceFooter}</p>
      </div>
      <div className="no-print card card-pad mx-auto mt-4 flex max-w-3xl justify-between text-sm"><span className="text-muted">{t("Người tạo")}</span><span>{order.createdBy ?? "—"}</span></div>
    </>
  );
}
