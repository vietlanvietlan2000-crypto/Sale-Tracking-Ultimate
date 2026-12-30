import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db";
import { getUser } from "@/lib/auth";
import { num } from "@/lib/format";
import { getI18n } from "@/lib/i18n-server";
import { indexOf, search } from "@/lib/search";
import { isLow, preOrderedQty } from "@/lib/services";
import { storageEnabled } from "@/lib/storage";
import { ProductForm, StockAdjustForm, type ProductRow } from "@/components/EntityForms";
import Filters from "@/components/Filters";
import { ProductThumb } from "@/components/ProductImage";
import { Empty, PageHeader, Stat } from "@/components/ui";

export default async function ProductsPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const { t, money, qty } = await getI18n();
  const { q = "", cat = "", filter = "" } = await searchParams;
  const where: Prisma.ProductWhereInput = {
    ...(cat ? { category: cat } : {}),
    ...(filter === "inactive" ? { active: false } : { active: true }),
  };
  const [raw, cats, user, ordered] = await Promise.all([
    prisma.product.findMany({ where, orderBy: { name: "asc" }, include: { _count: { select: { purchaseItems: true } } } }),
    prisma.product.findMany({ distinct: ["category"], select: { category: true }, where: { category: { not: "" } } }),
    getUser(),
    preOrderedQty(),
  ]);
  const { items: found, fuzzy } = search(indexOf(raw, (p) => ({ name: p.name, codes: [p.sku, p.barcode] })), q);
  const isAdmin = user?.role === "ADMIN";
  const uploads = storageEnabled();
  // Không gửi giá vốn xuống trình duyệt của nhân viên
  let rows: (ProductRow & { low: boolean })[] = found.map(({ _count, fromQuote, ...p }) => ({ ...p, low: isLow({ ...p, _count, fromQuote }), cost: isAdmin ? num(p.cost) : 0, price: num(p.price), stock: num(p.stock), minStock: num(p.minStock) }));
  if (filter === "low") rows = rows.filter((p) => p.low);
  const categories = cats.map((c) => c.category).sort();
  const stockValue = rows.reduce((s, p) => s + Math.max(p.stock, 0) * p.cost, 0);
  const lowCount = rows.filter((p) => p.low).length;
  return (
    <>
      <PageHeader title={t("Sản phẩm & tồn kho")} subtitle={t("{n} sản phẩm", { n: rows.length })}>
        <ProductForm categories={categories} isAdmin={isAdmin} uploads={uploads} />
      </PageHeader>
      <Filters q={q} placeholder={t("Tên, mã, mã vạch")}>
        <div>
          <label className="label">{t("Nhóm hàng")}</label>
          <select name="cat" defaultValue={cat} className="input"><option value="">{t("Tất cả")}</option>{categories.map((c) => <option key={c} value={c}>{c}</option>)}</select>
        </div>
        <div>
          <label className="label">{t("Hiển thị")}</label>
          <select name="filter" defaultValue={filter} className="input"><option value="">{t("Đang bán")}</option><option value="low">{t("Sắp hết hàng")}</option><option value="inactive">{t("Ngừng bán")}</option></select>
        </div>
      </Filters>
      {fuzzy && <p className="mb-4 rounded-xl bg-warn-soft px-3.5 py-2.5 text-sm text-warn">{t("Không có kết quả khớp hẳn. Gần giống:")}</p>}
      <div className="stats lg:grid-cols-3">
        {isAdmin && <Stat label={t("Giá trị tồn kho")} value={money(stockValue)} hint={t("Theo giá vốn")} />}
        <Stat label={t("Sắp hết / hết hàng")} value={String(lowCount)} tone={lowCount ? "warn" : "default"} />
        <Stat label={t("Số mặt hàng")} value={String(rows.length)} />
      </div>
      <div className="card overflow-x-auto">
        {rows.length === 0 ? (
          <Empty>{t("Chưa có sản phẩm. Bấm “Thêm sản phẩm” hoặc nhập dữ liệu từ app cũ trong Cài đặt.")}</Empty>
        ) : (
          <table className="table stack table-hover">
            <thead><tr><th>{t("Sản phẩm")}</th><th>{t("Nhóm")}</th>{isAdmin && <th className="num">{t("Giá vốn")}</th>}<th className="num">{t("Giá bán")}</th><th className="num">{t("Tồn kho")}</th>{isAdmin && <th className="num">{t("Giá trị tồn")}</th>}<th></th></tr></thead>
            <tbody>
              {rows.map((p) => (
                <tr key={p.id}>
                  <td className="wide">
                    <div className="flex items-center gap-3">
                      <ProductThumb src={p.imageUrl} name={p.name} />
                      <div><div className="font-medium">{p.name}</div><div className="text-xs text-muted">{p.sku}{p.barcode ? `, ${p.barcode}` : ""}</div></div>
                    </div>
                  </td>
                  <td className="hide-sm">{p.category}</td>
                  {isAdmin && <td data-label={t("Giá vốn")} className="num">{money(p.cost)}</td>}
                  <td data-label={t("Giá bán")} className="num">{money(p.price)}</td>
                  <td data-label={t("Tồn kho")} className={`num font-medium ${p.stock <= 0 ? "text-bad" : p.stock <= p.minStock ? "text-warn" : ""}`}><div>{qty(p.stock)} {p.unit}{ordered.has(p.id) && <div className="text-xs font-normal text-muted">{t("Khách đặt {n}", { n: qty(ordered.get(p.id)) })}</div>}</div></td>
                  {isAdmin && <td data-label={t("Giá trị tồn")} className="num">{money(Math.max(p.stock, 0) * p.cost)}</td>}
                  <td className="wide whitespace-nowrap text-right">
                    <span className="inline-flex gap-1"><ProductForm p={p} categories={categories} isAdmin={isAdmin} uploads={uploads} />{isAdmin && <StockAdjustForm p={p} />}</span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </>
  );
}
