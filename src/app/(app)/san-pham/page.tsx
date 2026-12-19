import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db";
import { getUser } from "@/lib/auth";
import { money, num, qty } from "@/lib/format";
import { ProductForm, StockAdjustForm, type ProductRow } from "@/components/EntityForms";
import { Empty, PageHeader, Stat } from "@/components/ui";

export default async function ProductsPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const { q = "", cat = "", filter = "" } = await searchParams;
  const where: Prisma.ProductWhereInput = {
    ...(q ? { OR: [{ name: { contains: q, mode: "insensitive" } }, { sku: { contains: q, mode: "insensitive" } }, { barcode: { contains: q } }] } : {}),
    ...(cat ? { category: cat } : {}),
    ...(filter === "inactive" ? { active: false } : { active: true }),
  };
  const [raw, cats, user] = await Promise.all([
    prisma.product.findMany({ where, orderBy: { name: "asc" } }),
    prisma.product.findMany({ distinct: ["category"], select: { category: true }, where: { category: { not: "" } } }),
    getUser(),
  ]);
  const isAdmin = user?.role === "ADMIN";
  // Không gửi giá vốn xuống trình duyệt của nhân viên
  let rows: ProductRow[] = raw.map((p) => ({ ...p, cost: isAdmin ? num(p.cost) : 0, price: num(p.price), stock: num(p.stock), minStock: num(p.minStock) }));
  if (filter === "low") rows = rows.filter((p) => p.stock <= p.minStock);
  const categories = cats.map((c) => c.category).sort();
  const stockValue = rows.reduce((s, p) => s + Math.max(p.stock, 0) * p.cost, 0);
  const lowCount = rows.filter((p) => p.stock <= p.minStock).length;
  return (
    <>
      <PageHeader title="Sản phẩm & tồn kho" subtitle={`${rows.length} sản phẩm`}>
        <ProductForm categories={categories} isAdmin={isAdmin} />
      </PageHeader>
      <form className="no-print mb-4 flex flex-wrap items-end gap-2">
        <div className="min-w-48 flex-1"><label className="label">Tìm kiếm</label><input name="q" defaultValue={q} className="input" placeholder="Tên, mã, mã vạch" /></div>
        <div>
          <label className="label">Nhóm hàng</label>
          <select name="cat" defaultValue={cat} className="input"><option value="">Tất cả</option>{categories.map((c) => <option key={c}>{c}</option>)}</select>
        </div>
        <div>
          <label className="label">Hiển thị</label>
          <select name="filter" defaultValue={filter} className="input"><option value="">Đang bán</option><option value="low">Sắp hết hàng</option><option value="inactive">Ngừng bán</option></select>
        </div>
        <button className="btn">Lọc</button>
      </form>
      <div className="mb-4 grid grid-cols-2 gap-3 sm:grid-cols-3">
        {isAdmin && <Stat label="Giá trị tồn kho" value={money(stockValue)} hint="Theo giá vốn" />}
        <Stat label="Sắp hết / hết hàng" value={String(lowCount)} tone={lowCount ? "warn" : "default"} />
        <Stat label="Số mặt hàng" value={String(rows.length)} />
      </div>
      <div className="card overflow-x-auto">
        {rows.length === 0 ? (
          <Empty>Chưa có sản phẩm. Bấm “Thêm sản phẩm” hoặc nhập dữ liệu từ app cũ trong Cài đặt.</Empty>
        ) : (
          <table className="table">
            <thead><tr><th>Sản phẩm</th><th>Nhóm</th>{isAdmin && <th className="num">Giá vốn</th>}<th className="num">Giá bán</th><th className="num">Tồn kho</th>{isAdmin && <th className="num">Giá trị tồn</th>}<th></th></tr></thead>
            <tbody>
              {rows.map((p) => (
                <tr key={p.id}>
                  <td>
                    <div className="flex items-center gap-2">
                      {p.imageUrl ? <img src={p.imageUrl} alt="" className="h-9 w-9 rounded object-cover" /> : <div className="h-9 w-9 rounded bg-slate-100" />}
                      <div><div className="font-medium">{p.name}</div><div className="text-xs text-slate-500">{p.sku}{p.barcode ? ` · ${p.barcode}` : ""}</div></div>
                    </div>
                  </td>
                  <td>{p.category}</td>
                  {isAdmin && <td className="num">{money(p.cost)}</td>}
                  <td className="num">{money(p.price)}</td>
                  <td className={`num font-medium ${p.stock <= 0 ? "text-red-600" : p.stock <= p.minStock ? "text-amber-600" : ""}`}>{qty(p.stock)} {p.unit}</td>
                  {isAdmin && <td className="num">{money(Math.max(p.stock, 0) * p.cost)}</td>}
                  <td className="whitespace-nowrap text-right">
                    <span className="inline-flex gap-1"><ProductForm p={p} categories={categories} isAdmin={isAdmin} />{isAdmin && <StockAdjustForm p={p} />}</span>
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
