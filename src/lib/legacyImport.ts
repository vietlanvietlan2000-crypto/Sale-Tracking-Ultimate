import "server-only";
import { Prisma, type PayMethod } from "@prisma/client";
import { prisma } from "./db";
import { parseDay } from "./format";

/* eslint-disable @typescript-eslint/no-explicit-any */
type Any = Record<string, any>;

const str = (v: unknown) => (v === null || v === undefined ? "" : String(v)).trim();
const numv = (v: unknown) => {
  const n = Number(v);
  return Number.isFinite(n) ? n : 0;
};
const day = (v: unknown) => {
  const s = str(v).slice(0, 10);
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return parseDay(s);
  const d = new Date(str(v));
  return Number.isNaN(d.getTime()) ? new Date() : d;
};
const method = (v: unknown): PayMethod => (/bank|chuy|ck|transfer/i.test(str(v)) ? "BANK" : "CASH");

/**
 * Nhập toàn bộ dữ liệu từ file sao lưu JSON của app Sale-Tracking cũ (nút "Sao lưu trên thiết bị").
 * Chỉ chạy khi database chưa có giao dịch, để tránh nhập trùng.
 */
export async function importLegacy(json: string) {
  let data: Any;
  try {
    data = JSON.parse(json);
  } catch {
    throw new Error("File không phải JSON hợp lệ.");
  }
  if (!Array.isArray(data.products)) throw new Error("File không đúng định dạng sao lưu của app cũ (thiếu danh sách sản phẩm).");
  const [s, p] = await Promise.all([prisma.sale.count(), prisma.purchase.count()]);
  if (s + p > 0) throw new Error("Database đã có đơn hàng. Chỉ nhập dữ liệu cũ vào database trống để tránh trùng lặp.");

  const products: Any[] = data.products ?? [];
  const customers: Any[] = data.customers ?? [];
  const suppliers: Any[] = data.suppliers ?? [];
  const sales: Any[] = data.sales ?? [];
  const purchases: Any[] = data.purchases ?? [];
  const expenses: Any[] = data.expenses ?? [];
  const payments: Any[] = data.payments ?? [];
  const supplierPayments: Any[] = data.supplierPayments ?? [];

  // Tồn kho = tổng nhập − tổng bán (cách app cũ tính)
  const stock = new Map<string, number>();
  for (const t of purchases) for (const i of t.items ?? []) stock.set(i.productId, (stock.get(i.productId) ?? 0) + numv(i.qty));
  for (const t of sales) for (const i of t.items ?? []) stock.set(i.productId, (stock.get(i.productId) ?? 0) - numv(i.qty));

  const productIds = new Set(products.map((x) => str(x.id)));
  const costOf = new Map(products.map((x) => [str(x.id), numv(x.cost)]));
  const customerIds = new Set(customers.map((x) => str(x.id)));
  const supplierIds = new Set(suppliers.map((x) => str(x.id)));
  const usedCodes = new Set<string>();
  const uniq = (code: string, fallback: string) => {
    let c = code || fallback;
    while (usedCodes.has(c)) c += "-1";
    usedCodes.add(c);
    return c;
  };
  let cashSeq = 0;
  const cashCode = (type: "IN" | "OUT") => uniq(`${type === "IN" ? "PT" : "PC"}-CU-${String(++cashSeq).padStart(5, "0")}`, "");

  const counts = { products: 0, customers: 0, suppliers: 0, sales: 0, purchases: 0, cash: 0 };
  const cash: Prisma.CashEntryCreateManyInput[] = [];

  await prisma.$transaction(
    async (tx) => {
      const skus = new Set((await tx.product.findMany({ select: { sku: true } })).map((x) => x.sku));
      for (const [idx, x] of products.entries()) {
        let sku = str(x.sku) || `SP-CU-${idx + 1}`;
        while (skus.has(sku)) sku += "-1";
        skus.add(sku);
        await tx.product.upsert({
          where: { id: str(x.id) },
          update: {},
          create: {
            id: str(x.id),
            sku,
            barcode: str(x.barcode) || null,
            name: str(x.name) || sku,
            category: str(x.category),
            unit: str(x.unit) || "cái",
            cost: numv(x.cost),
            price: numv(x.price),
            minStock: numv(x.minStock),
            stock: stock.get(str(x.id)) ?? 0,
            imageUrl: str(x.imageUrl || x.image) || null,
            active: x.active !== false,
          },
        });
        counts.products++;
      }
      const codes = { c: new Set<string>(), s: new Set<string>() };
      for (const [idx, x] of customers.entries()) {
        let code = str(x.code) || `KH-CU-${idx + 1}`;
        while (codes.c.has(code)) code += "-1";
        codes.c.add(code);
        await tx.customer.upsert({
          where: { id: str(x.id) },
          update: {},
          create: { id: str(x.id), code, name: str(x.name) || code, phone: str(x.phone), address: str(x.address), creditLimit: numv(x.creditLimit), openingDebt: numv(x.openingDebt), active: x.active !== false, note: str(x.note) },
        });
        counts.customers++;
      }
      for (const [idx, x] of suppliers.entries()) {
        let code = str(x.code) || `NCC-CU-${idx + 1}`;
        while (codes.s.has(code)) code += "-1";
        codes.s.add(code);
        await tx.supplier.upsert({
          where: { id: str(x.id) },
          update: {},
          create: { id: str(x.id), code, name: str(x.name) || code, phone: str(x.phone), address: str(x.address), taxCode: str(x.taxCode), openingDebt: numv(x.openingDebt), active: x.active !== false, note: str(x.note) },
        });
        counts.suppliers++;
      }

      for (const [idx, t] of sales.entries()) {
        const items = (t.items ?? []).filter((i: Any) => productIds.has(str(i.productId)) && numv(i.qty) > 0);
        if (!items.length) continue;
        const subtotal = items.reduce((s: number, i: Any) => s + numv(i.qty) * numv(i.unitPrice), 0);
        const discount = Math.min(Math.max(numv(t.discount), 0), subtotal);
        const total = subtotal - discount;
        const customerId = customerIds.has(str(t.customerId)) ? str(t.customerId) : null;
        const date = day(t.date);
        const code = uniq(str(t.code), `BH-CU-${idx + 1}`);
        const sale = await tx.sale.create({
          data: {
            code,
            date,
            customerId,
            guestName: customerId ? "" : str(t.customer),
            subtotal,
            discount,
            total,
            dueDate: t.dueDate ? day(t.dueDate) : null,
            note: str(t.note),
            createdBy: "Nhập từ app cũ",
            createdAt: t.createdAt ? new Date(t.createdAt) : undefined,
            items: { create: items.map((i: Any) => ({ productId: str(i.productId), quantity: numv(i.qty), price: numv(i.unitPrice), cost: costOf.get(str(i.productId)) ?? 0 })) },
          },
        });
        counts.sales++;
        // Khách lẻ (không có khách hàng) coi như đã trả đủ
        const paid = customerId ? Math.min(numv(t.paidAmount), total) : total;
        if (paid > 0) cash.push({ code: cashCode("IN"), date, type: "IN", amount: paid, method: method(t.payment), category: "Bán hàng", customerId, saleId: sale.id, note: `Thu tiền đơn ${code}`, createdBy: "Nhập từ app cũ" });
        for (const e of t.expenses ?? []) {
          if (numv(e.amount) > 0) cash.push({ code: cashCode("OUT"), date, type: "OUT", amount: numv(e.amount), method: "CASH", category: str(e.category) || "Khác", note: `Chi phí đơn ${code}${e.note ? " · " + str(e.note) : ""}`, createdBy: "Nhập từ app cũ" });
        }
      }

      for (const [idx, t] of purchases.entries()) {
        const items = (t.items ?? []).filter((i: Any) => productIds.has(str(i.productId)) && numv(i.qty) > 0);
        if (!items.length) continue;
        const total = items.reduce((s: number, i: Any) => s + numv(i.qty) * numv(i.unitCost), 0);
        const supplierId = supplierIds.has(str(t.supplierId)) ? str(t.supplierId) : null;
        const date = day(t.date);
        const code = uniq(str(t.code), `PN-CU-${idx + 1}`);
        const p = await tx.purchase.create({
          data: {
            code,
            date,
            supplierId,
            total,
            dueDate: t.dueDate ? day(t.dueDate) : null,
            note: [str(t.note), !supplierId && str(t.supplier) ? `NCC: ${str(t.supplier)}` : ""].filter(Boolean).join(" · "),
            createdBy: "Nhập từ app cũ",
            createdAt: t.createdAt ? new Date(t.createdAt) : undefined,
            items: { create: items.map((i: Any) => ({ productId: str(i.productId), quantity: numv(i.qty), cost: numv(i.unitCost) })) },
          },
        });
        counts.purchases++;
        const paid = supplierId ? Math.min(t.paidAmount === undefined ? total : numv(t.paidAmount), total) : total;
        if (paid > 0) cash.push({ code: cashCode("OUT"), date, type: "OUT", amount: paid, method: method(t.payment), category: "Nhập hàng", supplierId, purchaseId: p.id, note: `Trả tiền đơn ${code}`, createdBy: "Nhập từ app cũ" });
      }

      for (const e of expenses) {
        if (numv(e.amount) > 0) cash.push({ code: cashCode("OUT"), date: day(e.date), type: "OUT", amount: numv(e.amount), method: method(e.method), category: str(e.category) || "Khác", note: str(e.description), createdBy: "Nhập từ app cũ" });
      }
      for (const e of payments) {
        if (numv(e.amount) > 0 && customerIds.has(str(e.customerId)))
          cash.push({ code: cashCode("IN"), date: day(e.date), type: "IN", amount: numv(e.amount), method: method(e.method), category: "Thu nợ khách", customerId: str(e.customerId), note: str(e.note), createdBy: "Nhập từ app cũ" });
      }
      for (const e of supplierPayments) {
        if (numv(e.amount) > 0 && supplierIds.has(str(e.supplierId)))
          cash.push({ code: cashCode("OUT"), date: day(e.date), type: "OUT", amount: numv(e.amount), method: method(e.method), category: "Trả nợ NCC", supplierId: str(e.supplierId), note: str(e.note), createdBy: "Nhập từ app cũ" });
      }
      if (cash.length) await tx.cashEntry.createMany({ data: cash });
      counts.cash = cash.length;

      const st = data.settings ?? {};
      const shopName = str(st.shopName || st.storeName || st.name);
      if (shopName) await tx.setting.upsert({ where: { key: "shopName" }, create: { key: "shopName", value: shopName }, update: { value: shopName } });
    },
    { timeout: 120000, maxWait: 10000 },
  );
  return counts;
}
