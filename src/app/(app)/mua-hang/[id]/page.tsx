import { ArrowLeft, HandCoins, Plus } from "lucide-react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/db";
import { getUser } from "@/lib/auth";
import { dateVN, isoDay, num } from "@/lib/format";
import { getI18n } from "@/lib/i18n-server";
import { bankAccountOptions } from "@/lib/options";
import { getSettings, purchasePayments, remainingOf, sumPaid } from "@/lib/services";
import ActionButton from "@/components/ActionButton";
import CashForm from "@/components/CashForm";
import OrderShipping from "@/components/OrderShipping";
import PaymentHistory from "@/components/PaymentHistory";
import PrintButton from "@/components/PrintButton";
import { PageHeader, StatusBadge } from "@/components/ui";
import { cancelPurchaseAction } from "../../actions";

export default async function PurchaseDetail({ params }: { params: Promise<{ id: string }> }) {
  const { t, money, qty } = await getI18n();
  const { id } = await params;
  const [p, settings, user, allPayments, accounts] = await Promise.all([
    prisma.purchase.findUnique({ where: { id }, include: { supplier: true, items: { include: { product: true } }, shipments: { include: { carrier: { select: { name: true } }, payment: { select: { code: true, method: true, bankAccount: { select: { name: true } } } } }, orderBy: { createdAt: "asc" } } } }),
    getSettings(),
    getUser(),
    purchasePayments([id]),
    bankAccountOptions(),
  ]);
  if (!p) notFound();
  const payments = allPayments.get(id) ?? [];
  const paid = sumPaid(payments);
  const remaining = p.status === "COMPLETED" ? remainingOf(p.total, payments) : 0;
  return (
    <>
      <PageHeader title={p.code}>
        <Link href="/mua-hang" className="btn"><ArrowLeft />{t("Danh sách")}</Link>
        <Link href="/mua-hang/moi" className="btn"><Plus />{t("Đơn mới")}</Link>
        <PrintButton />
        {p.supplier && remaining > 0 && (
          <CashForm accounts={accounts} key={remaining} type="OUT" today={isoDay()} categories={["Trả nợ NCC"]} fixedSupplier={{ id: p.supplier.id, name: p.supplier.name, code: p.supplier.code }} purchaseId={p.id} maxAmount={remaining} defaultCategory="Trả nợ NCC" defaultAmount={remaining} trigger={<><HandCoins />{t("Trả tiền")}</>} triggerClass="btn btn-primary" />
        )}
        {user?.role === "ADMIN" && p.status === "COMPLETED" && (
          <ActionButton action={cancelPurchaseAction.bind(null, p.id)} confirm={t("Hủy đơn mua này? Số lượng sẽ bị trừ khỏi kho và các phiếu chi, phí vận chuyển của đơn sẽ bị xóa khỏi sổ.")}>{t("Hủy đơn")}</ActionButton>
        )}
      </PageHeader>
      <div className="card print-area mx-auto max-w-3xl p-5 sm:p-8">
        <div className="flex flex-wrap items-start justify-between gap-4 border-b border-line pb-4">
          <div>
            <img src="/icon-lyn.png" alt="LYN authentic" className="logo-lyn mb-3 w-56 max-w-full" />
            <div className="text-xl font-bold">{settings.shopName}</div>
            {settings.shopAddress && <div className="text-sm text-muted">{settings.shopAddress}</div>}
          </div>
          <div className="sm:text-right">
            <div className="text-xl font-bold">{t("Phiếu nhập hàng")}</div>
            <div className="text-sm">{t("Số")}: {p.code}</div>
            <div className="text-sm">{t("Ngày")}: {dateVN(p.date)}</div>
            <div className="no-print mt-1"><StatusBadge status={p.status} remaining={remaining} /></div>
          </div>
        </div>
        <div className="py-3 text-sm">
          <div>{t("Nhà cung cấp")}: <b>{p.supplier?.name ?? "—"}</b></div>
          {p.supplier?.phone && <div>{t("Điện thoại")}: {p.supplier.phone}</div>}
        </div>
        <div className="-mx-4"><table className="table stack table-hover">
          <thead><tr><th>#</th><th>{t("Sản phẩm")}</th><th className="num">{t("SL")}</th><th className="num">{t("Giá nhập")}</th><th className="num">{t("Thành tiền")}</th></tr></thead>
          <tbody>
            {p.items.map((i, idx) => (
              <tr key={i.id}>
                <td className="hide-sm">{idx + 1}</td>
                <td className="wide font-medium">{i.product.name}</td>
                <td className="num" data-label={t("SL")}>{qty(i.quantity)} {i.product.unit}</td>
                <td className="num" data-label={t("Giá nhập")}>{money(i.cost)}</td>
                <td className="num font-medium" data-label={t("Thành tiền")}>{money(num(i.quantity) * num(i.cost))}</td>
              </tr>
            ))}
          </tbody>
        </table></div>
        <div className="ml-auto mt-3 space-y-2 text-sm sm:max-w-xs">
          <div className="flex justify-between text-lg font-bold"><span>{t("Tổng cộng")}</span><span>{money(p.total)}</span></div>
          <div className="flex justify-between"><span>{t("Đã trả")}</span><span>{money(paid)}</span></div>
          {p.status === "COMPLETED" && <div className={`flex justify-between font-semibold ${remaining > 0 ? "text-bad" : "text-good"}`}><span>{t("Còn nợ NCC")}</span><span>{money(remaining)}</span></div>}
          {p.dueDate && <div className="flex justify-between"><span>{t("Hạn thanh toán")}</span><span>{dateVN(p.dueDate)}</span></div>}
        </div>
        <PaymentHistory payments={payments} />
        {p.note && <p className="mt-3 text-sm">{t("Ghi chú")}: {p.note}</p>}
      </div>
      <div className="no-print card card-pad mx-auto mt-4 max-w-3xl text-sm">
        <OrderShipping shipments={p.shipments} order={{ purchaseId: p.id }} editable={p.status === "COMPLETED"} isAdmin={user?.role === "ADMIN"} />
        <div className="text-muted">{t("Người tạo")}: {p.createdBy ?? "—"}</div>
      </div>
    </>
  );
}
