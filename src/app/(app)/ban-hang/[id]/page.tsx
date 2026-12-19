import Link from "next/link";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/db";
import { getUser } from "@/lib/auth";
import { dateVN, methodLabel, money, num, qty } from "@/lib/format";
import { getSettings } from "@/lib/services";
import ActionButton from "@/components/ActionButton";
import PrintButton from "@/components/PrintButton";
import { PageHeader, StatusBadge } from "@/components/ui";
import { cancelSaleAction } from "../../actions";

export default async function SaleDetail({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const [sale, settings, user] = await Promise.all([
    prisma.sale.findUnique({ where: { id }, include: { customer: true, items: { include: { product: true } }, cashEntries: { orderBy: { date: "asc" } } } }),
    getSettings(),
    getUser(),
  ]);
  if (!sale) notFound();
  const paid = sale.cashEntries.filter((c) => c.type === "IN").reduce((s, c) => s + num(c.amount), 0);
  const profit = sale.items.reduce((s, i) => s + num(i.quantity) * (num(i.price) - num(i.cost)), 0) - num(sale.discount);
  return (
    <>
      <PageHeader title={`Đơn bán ${sale.code}`}>
        <Link href="/ban-hang" className="btn">← Danh sách</Link>
        <Link href="/ban-hang/moi" className="btn">+ Đơn mới</Link>
        <PrintButton />
        {user?.role === "ADMIN" && sale.status === "COMPLETED" && (
          <ActionButton action={cancelSaleAction.bind(null, sale.id)} confirm="Hủy đơn này? Hàng sẽ được trả về kho và các phiếu thu của đơn sẽ bị xóa.">Hủy đơn</ActionButton>
        )}
      </PageHeader>

      <div className="card print-area mx-auto max-w-3xl p-6 sm:p-8">
        <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-200 pb-4">
          <div>
            <div className="text-lg font-bold">{settings.shopName}</div>
            {settings.shopAddress && <div className="text-sm text-slate-600">{settings.shopAddress}</div>}
            {settings.shopPhone && <div className="text-sm text-slate-600">ĐT: {settings.shopPhone}</div>}
          </div>
          <div className="text-right">
            <div className="text-lg font-bold uppercase">Hóa đơn bán hàng</div>
            <div className="text-sm">Số: {sale.code}</div>
            <div className="text-sm">Ngày: {dateVN(sale.date)}</div>
            <div className="no-print mt-1"><StatusBadge status={sale.status} /></div>
          </div>
        </div>
        <div className="py-3 text-sm">
          <div>Khách hàng: <b>{sale.customer?.name ?? (sale.guestName || "Khách lẻ")}</b></div>
          {sale.customer?.phone && <div>Điện thoại: {sale.customer.phone}</div>}
          {sale.customer?.address && <div>Địa chỉ: {sale.customer.address}</div>}
        </div>
        <table className="table">
          <thead><tr><th>#</th><th>Sản phẩm</th><th className="num">SL</th><th className="num">Đơn giá</th><th className="num">Thành tiền</th></tr></thead>
          <tbody>
            {sale.items.map((i, idx) => (
              <tr key={i.id}>
                <td>{idx + 1}</td>
                <td>{i.product.name}</td>
                <td className="num">{qty(i.quantity)} {i.product.unit}</td>
                <td className="num">{money(i.price)}</td>
                <td className="num">{money(num(i.quantity) * num(i.price))}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <div className="ml-auto mt-3 max-w-xs space-y-1 text-sm">
          <div className="flex justify-between"><span>Tổng tiền hàng</span><span>{money(sale.subtotal)}</span></div>
          {num(sale.discount) > 0 && <div className="flex justify-between"><span>Chiết khấu</span><span>−{money(sale.discount)}</span></div>}
          <div className="flex justify-between text-base font-bold"><span>Tổng cộng</span><span>{money(sale.total)}</span></div>
          <div className="flex justify-between"><span>Đã thanh toán</span><span>{money(paid)}</span></div>
          {num(sale.total) - paid > 0 && <div className="flex justify-between font-semibold text-red-600"><span>Còn nợ</span><span>{money(num(sale.total) - paid)}</span></div>}
          {sale.dueDate && <div className="flex justify-between"><span>Hạn thanh toán</span><span>{dateVN(sale.dueDate)}</span></div>}
        </div>
        {sale.note && <p className="mt-3 text-sm">Ghi chú: {sale.note}</p>}
        <p className="mt-6 text-center text-sm italic text-slate-600">{settings.invoiceFooter}</p>
      </div>

      <div className="no-print mx-auto mt-4 grid max-w-3xl gap-4 sm:grid-cols-2">
        <div className="card card-pad text-sm">
          <div className="mb-2 font-semibold">Thông tin nội bộ</div>
          {user?.role === "ADMIN" && <div className="flex justify-between"><span className="text-slate-500">Lợi nhuận gộp</span><span className="font-medium">{money(profit)}</span></div>}
          <div className="flex justify-between"><span className="text-slate-500">Người tạo</span><span>{sale.createdBy ?? "—"}</span></div>
        </div>
        <div className="card card-pad text-sm">
          <div className="mb-2 font-semibold">Phiếu thu của đơn</div>
          {sale.cashEntries.length === 0 && <div className="text-slate-500">Chưa có.</div>}
          {sale.cashEntries.map((c) => (
            <div key={c.id} className="flex justify-between"><span>{c.code} · {methodLabel[c.method]}</span><span>{money(c.amount)}</span></div>
          ))}
          {sale.customer && num(sale.total) - paid > 0 && (
            <Link href={`/khach-hang/${sale.customer.id}`} className="mt-2 inline-block text-brand-600 hover:underline">Thu nợ khách này →</Link>
          )}
        </div>
      </div>
    </>
  );
}
