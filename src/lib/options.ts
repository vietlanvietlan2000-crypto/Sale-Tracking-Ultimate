import "server-only";
import { prisma } from "./db";
import { num } from "./format";
import { customerDebts, supplierDebts } from "./services";
import type { FundOpt } from "@/components/FundSelect";
import type { CarrierOpt, PartyOpt, ProductOpt } from "@/components/OrderForm";

/** `also`: mã sản phẩm luôn phải có trong danh sách dù đã ngừng bán, ví dụ hàng trong đơn đặt trước */
export async function productOptions(also: string[] = []): Promise<ProductOpt[]> {
  const rows = await prisma.product.findMany({ where: { OR: [{ active: true }, { id: { in: also } }] }, orderBy: { name: "asc" } });
  return rows.map((p) => ({ id: p.id, sku: p.sku, barcode: p.barcode, name: p.name, unit: p.unit, price: num(p.price), cost: num(p.cost), stock: num(p.stock), imageUrl: p.imageUrl }));
}

export async function productCategories(): Promise<string[]> {
  const rows = await prisma.product.findMany({ where: { category: { not: "" } }, distinct: ["category"], select: { category: true }, orderBy: { category: "asc" } });
  return rows.map((r) => r.category);
}

export async function customerOptions(also = ""): Promise<PartyOpt[]> {
  const [rows, debts] = await Promise.all([prisma.customer.findMany({ where: { OR: [{ active: true }, { id: also }] }, orderBy: { name: "asc" } }), customerDebts()]);
  return rows.map((c) => ({ id: c.id, code: c.code, name: c.name, phone: c.phone, debt: debts.get(c.id) ?? 0 }));
}

export async function carrierOptions(): Promise<CarrierOpt[]> {
  return prisma.carrier.findMany({ where: { active: true }, orderBy: { name: "asc" }, select: { id: true, name: true, code: true } });
}

export async function bankAccountOptions(): Promise<FundOpt[]> {
  return prisma.bankAccount.findMany({ where: { active: true }, orderBy: { createdAt: "asc" }, select: { id: true, name: true } });
}

export async function supplierOptions(): Promise<PartyOpt[]> {
  const [rows, debts] = await Promise.all([prisma.supplier.findMany({ where: { active: true }, orderBy: { name: "asc" } }), supplierDebts()]);
  return rows.map((c) => ({ id: c.id, code: c.code, name: c.name, phone: c.phone, debt: debts.get(c.id) ?? 0 }));
}

/** Đọc tham số lọc ngày; mặc định từ đầu tháng tới hôm nay */
export function rangeParams(sp: Record<string, string | string[] | undefined>) {
  const today = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Ho_Chi_Minh" }).format(new Date());
  const one = (k: string) => (typeof sp[k] === "string" ? (sp[k] as string) : "");
  const valid = (v: string) => /^\d{4}-\d{2}-\d{2}$/.test(v);
  const from = valid(one("from")) ? one("from") : today.slice(0, 8) + "01";
  const to = valid(one("to")) ? one("to") : today;
  const page = Math.max(1, Number(one("page")) || 1);
  return { from, to, q: one("q"), page, one };
}
