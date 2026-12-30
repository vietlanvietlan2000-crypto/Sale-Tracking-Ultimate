import { CalendarClock } from "lucide-react";
import Link from "next/link";
import { deleteOrderQuote } from "@/app/(app)/actions";
import ActionButton from "@/components/ActionButton";
import Filters from "@/components/Filters";
import OrderPriceForm, { OrderTermsForm } from "@/components/OrderPriceForm";
import { ProductThumb } from "@/components/ProductImage";
import { Empty, PageHeader, Pager } from "@/components/ui";
import { requireUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { dateVN, num } from "@/lib/format";
import { getI18n } from "@/lib/i18n-server";
import { orderPrice, usd } from "@/lib/orderPrice";
import { indexOf, search } from "@/lib/search";
import { getOrderTerms } from "@/lib/services";
import { storageEnabled } from "@/lib/storage";

const SIZE = 30;

export default async function OrderPricePage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const user = await requireUser();
  const isAdmin = user.role === "ADMIN";
  const { t, money, qty } = await getI18n();
  const { q = "", page: pageText } = await searchParams;
  const [{ terms, fixedRate, rateAt }, raw] = await Promise.all([getOrderTerms(), prisma.orderQuote.findMany({ orderBy: { createdAt: "desc" }, include: { product: { select: { sku: true, active: true } } } })]);
  const { items, fuzzy } = search(indexOf(raw, (r) => ({ name: `${r.name} ${r.createdBy}` })), q);
  const pages = Math.max(1, Math.ceil(items.length / SIZE));
  const page = Math.min(pages, Math.max(1, Math.floor(Number(pageText)) || 1));
  const rows = items.slice((page - 1) * SIZE, page * SIZE).map((r) => {
    const input = { priceUsd: num(r.priceUsd), taxPct: num(r.taxPct), rate: num(r.rate), weightKg: num(r.weightKg), shipPerKg: num(r.shipPerKg), markupPct: num(r.markupPct) };
    return { ...r, ...input, ...orderPrice(input) };
  });
  const rateNote = fixedRate ? t("Do quản trị đặt") : rateAt ? t("Vietcombank bán ra, {date}", { date: dateVN(rateAt) }) : terms.rate ? t("Tỷ giá của bảng giá gần nhất, vì chưa kết nối được Vietcombank") : "";
  return (
    <>
      <PageHeader title={t("Tính giá hàng order")} subtitle={t("Giá mua ở Mỹ đổi ra giá vốn và giá bán tham khảo")}>
        {isAdmin && <OrderTermsForm terms={terms} fixedRate={fixedRate} />}
      </PageHeader>
      <OrderPriceForm terms={terms} rateNote={rateNote} uploads={storageEnabled()} isAdmin={isAdmin} />
      <Filters q={q} placeholder={t("Tên món hàng, người tính")} />
      {fuzzy && <p className="mb-4 rounded-xl bg-warn-soft px-3.5 py-2.5 text-sm text-warn">{t("Không có kết quả khớp hẳn. Gần giống:")}</p>}
      <div className="card overflow-x-auto">
        {rows.length === 0 ? <Empty>{t(q ? "Không tìm thấy bảng giá nào." : "Chưa lưu bảng giá nào.")}</Empty> : (
          <table className="table stack table-hover">
            <thead><tr><th>{t("Món hàng")}</th><th>{t("Ngày")}</th><th className="num">{t("Giá ở Mỹ")}</th><th className="num">{t("Giá vốn tham khảo")}</th><th className="num">{t("Vận chuyển|phí")}</th><th className="num">{t("Giá bán tham khảo")}</th><th></th></tr></thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.id}>
                  <td className="wide max-sm:text-base">
                    <div className="flex items-center gap-3">
                      {r.imageUrl
                        ? <a href={r.imageUrl} target="_blank" rel="noreferrer" aria-label={`${t("Xem ảnh")}: ${r.name}`} className="shrink-0"><ProductThumb src={r.imageUrl} name={r.name} className="size-14" /></a>
                        : <ProductThumb src={null} name={r.name} className="size-14" />}
                      <span className="min-w-0 font-medium [overflow-wrap:anywhere]">{r.name}{r.product && <Link href={`/san-pham?q=${encodeURIComponent(r.product.sku)}${r.product.active ? "" : "&filter=inactive"}`} className="link block text-xs font-normal">{r.product.sku}</Link>}</span>
                    </div>
                  </td>
                  <td data-label={t("Ngày")}><div>{dateVN(r.createdAt)}<div className="text-xs text-muted">{r.createdBy}</div></div></td>
                  <td data-label={t("Giá ở Mỹ")} className="num"><div>{usd(r.priceUsd)}<div className="text-xs text-muted">{t("Thuế {n}%", { n: qty(r.taxPct) })}</div></div></td>
                  <td data-label={t("Giá vốn tham khảo")} className="num"><div>{money(r.cost)}<div className="text-xs text-muted">{t("Tỷ giá {n}", { n: qty(r.rate) })}</div></div></td>
                  <td data-label={t("Vận chuyển|phí")} className="num"><div>{r.ship ? money(r.ship) : t("Chưa tính")}{r.ship > 0 && <div className="text-xs text-muted">{qty(r.weightKg)} kg</div>}</div></td>
                  <td data-label={t("Giá bán tham khảo")} className="num font-semibold"><div>{money(r.price)}{r.markupPct > 0 && <div className="text-xs font-normal text-muted">{t("Tiền lời {n}%", { n: qty(r.markupPct) })}</div>}</div></td>
                  <td className="wide text-right"><span className="inline-flex flex-wrap justify-end gap-1">{r.product?.active && <Link href={`/dat-hang/moi?sp=${r.productId}`} className="btn btn-sm"><CalendarClock />{t("Đặt trước")}</Link>}{(isAdmin || r.userId === user.id) && <ActionButton action={deleteOrderQuote.bind(null, r.id)} confirm={t("Xóa bảng giá \"{name}\"? Nếu món này chưa có tồn kho hay đơn nào thì sản phẩm của nó cũng bị xóa.", { name: r.name })}>{t("Xóa")}</ActionButton>}</span></td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
        <Pager page={page} pages={pages} base="/tinh-gia" params={{ q }} />
      </div>
    </>
  );
}
