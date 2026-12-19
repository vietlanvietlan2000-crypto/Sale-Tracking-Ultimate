import Link from "next/link";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/db";
import { getUser } from "@/lib/auth";
import { dateVN, methodLabel, money, num, qty } from "@/lib/format";
import { getSettings } from "@/lib/services";
import ActionButton from "@/components/ActionButton";
import PrintButton from "@/components/PrintButton";
import { PageHeader, StatusBadge } from "@/components/ui";
import { cancelPurchaseAction } from "../../actions";

export default async function PurchaseDetail({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const [p, settings, user] = await Promise.all([
    prisma.purchase.findUnique({ where: { id }, include: { supplier: true, items: { include: { product: true } }, cashEntries: { orderBy: { date: "asc" } } } }),
    getSettings(),
    getUser(),
  ]);
  if (!p) notFound();
  const paid = p.cashEntries.filter((c) => c.type === "OUT").reduce((s, c) => s + num(c.amount), 0);
  return (
    <>
      <PageHeader title={`Đơn mua ${p.code}`}>
        <Link href="/mua-hang" className="btn">← Danh sách</Link>
        <Link href="/mua-hang/moi" className="btn">+ Đơn mới</Link>
        <PrintButton />
        {user?.role === "ADMIN" && p.status === "COMPLETED" && (
          <ActionButton action={cancelPurchaseAction.bind(null, p.id)} confirm="Hủy đơn mua này? Số lượng sẽ bị trừ khỏi kho và các phiếu chi của đơn sẽ bị xóa.">Hủy đơn</ActionButton>
        )}
      </PageHeader>
      <div className="card print-area mx-auto max-w-3xl p-6 sm:p-8">
        <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-200 pb-4">
          <div>
            <div className="text-lg font-bold">{settings.shopName}</div>
            {settings.shopAddress && <div className="text-sm text-slate-600">{settings.shopAddress}</div>}
          </div>
          <div className="text-right">
            <div className="text-lg font-bold uppercase">Phiếu nhập hàng</div>
            <div className="text-sm">Số: {p.code}</div>
            <div className="text-sm">Ngày: {dateVN(p.date)}</div>
            <div className="no-print mt-1"><StatusBadge status={p.status} /></div>
          </div>
        </div>
        <div className="py-3 text-sm">
          <div>Nhà cung cấp: <b>{p.supplier?.name ?? "—"}</b></div>
          {p.supplier?.phone && <div>Điện thoại: {p.supplier.phone}</div>}
        </div>
        <table className="table">
          <thead><tr><th>#</th><th>Sản phẩm</th><th className="num">SL</th><th className="num">Giá nhập</th><th className="num">Thành tiền</th></tr></thead>
          <tbody>
            {p.items.map((i, idx) => (
              <tr key={i.id}>
                <td>{idx + 1}</td>
                <td>{i.product.name}</td>
                <td className="num">{qty(i.quantity)} {i.product.unit}</td>
                <td className="num">{money(i.cost)}</td>
                <td className="num">{money(num(i.quantity) * num(i.cost))}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <div className="ml-auto mt-3 max-w-xs space-y-1 text-sm">
          <div className="flex justify-between text-base font-bold"><span>Tổng cộng</span><span>{money(p.total)}</span></div>
          <div className="flex justify-between"><span>Đã trả</span><span>{money(paid)}</span></div>
          {num(p.total) - paid > 0 && <div className="flex justify-between font-semibold text-red-600"><span>Còn nợ NCC</span><span>{money(num(p.total) - paid)}</span></div>}
          {p.dueDate && <div className="flex justify-between"><span>Hạn thanh toán</span><span>{dateVN(p.dueDate)}</span></div>}
        </div>
        {p.note && <p className="mt-3 text-sm">Ghi chú: {p.note}</p>}
      </div>
      <div className="no-print card card-pad mx-auto mt-4 max-w-3xl text-sm">
        <div className="mb-2 font-semibold">Phiếu chi của đơn</div>
        {p.cashEntries.length === 0 && <div className="text-slate-500">Chưa có.</div>}
        {p.cashEntries.map((c) => (
          <div key={c.id} className="flex justify-between"><span>{c.code} · {methodLabel[c.method]}</span><span>{money(c.amount)}</span></div>
        ))}
        <div className="mt-2 text-slate-500">Người tạo: {p.createdBy ?? "—"}</div>
      </div>
    </>
  );
}
