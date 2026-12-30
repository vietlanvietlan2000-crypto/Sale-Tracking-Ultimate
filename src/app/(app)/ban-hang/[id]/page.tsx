import { ArrowLeft, HandCoins, Plus } from "lucide-react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/db";
import { getUser } from "@/lib/auth";
import { dateVN, isoDay, num } from "@/lib/format";
import { getI18n } from "@/lib/i18n-server";
import { bankAccountOptions } from "@/lib/options";
import { getSettings, salePayments, remainingOf, sumPaid } from "@/lib/services";
import ActionButton from "@/components/ActionButton";
import CashForm from "@/components/CashForm";
import OrderShipping from "@/components/OrderShipping";
import PaymentHistory from "@/components/PaymentHistory";
import PrintButton from "@/components/PrintButton";
import { PageHeader, StatusBadge } from "@/components/ui";
import { cancelSaleAction } from "../../actions";

export default async function SaleDetail({ params }: { params: Promise<{ id: string }> }) {
  const { t, money, qty } = await getI18n();
  const { id } = await params;
  const [sale, settings, user, allPayments, accounts] = await Promise.all([
    prisma.sale.findUnique({ where: { id }, include: { customer: true, preOrder: { select: { id: true, code: true } }, items: { include: { product: true } }, shipments: { include: { carrier: { select: { name: true } }, payment: { select: { code: true, method: true, bankAccount: { select: { name: true } } } } }, orderBy: { createdAt: "asc" } } } }),
    getSettings(),
    getUser(),
    salePayments([id]),
    bankAccountOptions(),
  ]);
  if (!sale) notFound();
  const payments = allPayments.get(id) ?? [];
  const paid = sumPaid(payments);
  const remaining = sale.status === "COMPLETED" ? remainingOf(sale.total, payments) : 0;
  const profit = sale.items.reduce((s, i) => s + num(i.quantity) * (num(i.price) - num(i.cost)), 0) - num(sale.discount);
  const shipping = sale.shipments.reduce((s, x) => s + num(x.fee), 0);
  return (
    <>
      <PageHeader title={sale.code}>
        <Link href="/ban-hang" className="btn"><ArrowLeft />{t("Danh sách")}</Link>
        <Link href="/ban-hang/moi" className="btn"><Plus />{t("Đơn mới")}</Link>
        <PrintButton />
        {sale.customer && remaining > 0 && (
          <CashForm accounts={accounts} key={remaining} type="IN" today={isoDay()} categories={["Thu nợ khách"]} fixedCustomer={{ id: sale.customer.id, name: sale.customer.name, code: sale.customer.code }} saleId={sale.id} maxAmount={remaining} defaultCategory="Thu nợ khách" defaultAmount={remaining} trigger={<><HandCoins />{t("Thu tiền")}</>} triggerClass="btn btn-primary" />
        )}
        {user?.role === "ADMIN" && sale.status === "COMPLETED" && (
          <ActionButton action={cancelSaleAction.bind(null, sale.id)} confirm={sale.preOrder ? t("Hủy đơn này? Hàng được trả về kho, các phiếu thu và phí vận chuyển của đơn bị xóa khỏi sổ. Đơn đặt {code} mở lại, tiền cọc giữ nguyên.", { code: sale.preOrder.code }) : t("Hủy đơn này? Hàng sẽ được trả về kho và các phiếu thu, phí vận chuyển của đơn sẽ bị xóa khỏi sổ.")}>{t("Hủy đơn")}</ActionButton>
        )}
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
            <div className="text-xl font-bold">{t("Hóa đơn bán hàng")}</div>
            <div className="text-sm">{t("Số")}: {sale.code}</div>
            <div className="text-sm">{t("Ngày")}: {dateVN(sale.date)}</div>
            <div className="no-print mt-1"><StatusBadge status={sale.status} remaining={remaining} /></div>
          </div>
        </div>
        <div className="py-3 text-sm">
          <div>{t("Khách hàng")}: <b>{sale.customer?.name ?? (sale.guestName || t("Khách lẻ"))}</b></div>
          {sale.customer?.phone && <div>{t("Điện thoại")}: {sale.customer.phone}</div>}
          {sale.customer?.address && <div>{t("Địa chỉ")}: {sale.customer.address}</div>}
        </div>
        <div className="-mx-4"><table className="table stack table-hover">
          <thead><tr><th>#</th><th>{t("Sản phẩm")}</th><th className="num">{t("SL")}</th><th className="num">{t("Đơn giá")}</th><th className="num">{t("Thành tiền")}</th></tr></thead>
          <tbody>
            {sale.items.map((i, idx) => (
              <tr key={i.id}>
                <td className="hide-sm">{idx + 1}</td>
                <td className="wide font-medium">{i.product.name}</td>
                <td className="num" data-label={t("SL")}>{qty(i.quantity)} {i.product.unit}</td>
                <td className="num" data-label={t("Đơn giá")}>{money(i.price)}</td>
                <td className="num font-medium" data-label={t("Thành tiền")}>{money(num(i.quantity) * num(i.price))}</td>
              </tr>
            ))}
          </tbody>
        </table></div>
        <div className="ml-auto mt-3 space-y-2 text-sm sm:max-w-xs">
          <div className="flex justify-between"><span>{t("Tổng tiền hàng")}</span><span>{money(sale.subtotal)}</span></div>
          {num(sale.discount) > 0 && <div className="flex justify-between"><span>{t("Chiết khấu")}</span><span>−{money(sale.discount)}</span></div>}
          <div className="flex justify-between text-lg font-bold"><span>{t("Tổng cộng")}</span><span>{money(sale.total)}</span></div>
          <div className="flex justify-between"><span>{t("Đã thanh toán")}</span><span>{money(paid)}</span></div>
          {sale.status === "COMPLETED" && <div className={`flex justify-between font-semibold ${remaining > 0 ? "text-bad" : "text-good"}`}><span>{t("Còn nợ")}</span><span>{money(remaining)}</span></div>}
          {sale.dueDate && <div className="flex justify-between"><span>{t("Hạn thanh toán")}</span><span>{dateVN(sale.dueDate)}</span></div>}
        </div>
        <PaymentHistory payments={payments} />
        {sale.note && <p className="mt-3 text-sm">{t("Ghi chú")}: {sale.note}</p>}
        <p className="mt-6 text-center text-sm italic text-muted">{settings.invoiceFooter}</p>
      </div>

      <div className="no-print card card-pad mx-auto mt-4 max-w-3xl text-sm">
          <div className="card-title mb-2">{t("Thông tin nội bộ")}</div>
          <OrderShipping shipments={sale.shipments} order={{ saleId: sale.id }} editable={sale.status === "COMPLETED"} isAdmin={user?.role === "ADMIN"} />
          {user?.role === "ADMIN" && <div className="flex justify-between"><span className="text-muted">{t("Lợi nhuận gộp")}</span><span className="font-medium tabular-nums">{money(profit)}</span></div>}
          {user?.role === "ADMIN" && shipping > 0 && <div className="flex justify-between"><span className="text-muted">{t("Lợi nhuận sau phí vận chuyển")}</span><span className={`font-medium tabular-nums ${profit < shipping ? "text-bad" : "text-good"}`}>{money(profit - shipping)}</span></div>}
          {sale.preOrder && <div className="flex justify-between"><span className="text-muted">{t("Chuyển từ đơn đặt")}</span><Link href={`/dat-hang/${sale.preOrder.id}`} className="link">{sale.preOrder.code}</Link></div>}
          <div className="flex justify-between"><span className="text-muted">{t("Người tạo")}</span><span>{sale.createdBy ?? "—"}</span></div>
      </div>
    </>
  );
}
