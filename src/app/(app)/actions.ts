"use server";
import bcrypt from "bcryptjs";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db";
import { requireAdmin, requireUser } from "@/lib/auth";
import { nextPartyCode } from "@/lib/codes";
import { isOrderEntry, parseDay } from "@/lib/format";
import {
  cancelPurchase,
  cancelSale,
  createCashEntry,
  createPurchase,
  createSale,
  getSettings,
  withTx,
} from "@/lib/services";

export type ActionState = { error?: string; ok?: string } | undefined;

function errMsg(e: unknown) {
  if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002") return "Mã này đã tồn tại, hãy dùng mã khác.";
  if (e instanceof Error) return e.message;
  return "Có lỗi xảy ra.";
}
const s = (f: FormData, k: string) => String(f.get(k) ?? "").trim();
const n = (f: FormData, k: string) => {
  const v = Number(s(f, k));
  return Number.isFinite(v) ? v : 0;
};
const optDay = (v: string) => (v ? parseDay(v) : null);

function refresh() {
  revalidatePath("/", "layout");
}

/* ---------- Sản phẩm ---------- */
export async function saveProduct(_: ActionState, f: FormData): Promise<ActionState> {
  const isAdmin = (await requireUser()).role === "ADMIN";
  try {
    const id = s(f, "id");
    const name = s(f, "name");
    if (!name) return { error: "Nhập tên sản phẩm." };
    let sku = s(f, "sku");
    if (!sku) {
      const count = await prisma.product.count();
      sku = "SP" + String(count + 1).padStart(4, "0");
    }
    const data = {
      sku,
      name,
      barcode: s(f, "barcode") || null,
      category: s(f, "category"),
      unit: s(f, "unit") || "cái",
      // Nhân viên không được đặt giá vốn, và chỉ đặt giá bán khi tạo sản phẩm mới
      ...(isAdmin ? { cost: n(f, "cost") } : {}),
      ...(isAdmin || !id ? { price: n(f, "price") } : {}),
      minStock: n(f, "minStock"),
      imageUrl: s(f, "imageUrl") || null,
      active: s(f, "active") !== "false",
    };
    if (id) await prisma.product.update({ where: { id }, data });
    else await prisma.product.create({ data: { ...data, stock: isAdmin ? n(f, "stock") : 0 } });
    refresh();
    return { ok: "Đã lưu sản phẩm." };
  } catch (e) {
    return { error: errMsg(e) };
  }
}

/** Điều chỉnh tồn kho sau kiểm kê */
export async function adjustStock(_: ActionState, f: FormData): Promise<ActionState> {
  await requireAdmin();
  try {
    await prisma.product.update({ where: { id: s(f, "id") }, data: { stock: n(f, "stock") } });
    refresh();
    return { ok: "Đã cập nhật tồn kho." };
  } catch (e) {
    return { error: errMsg(e) };
  }
}

/* ---------- Khách hàng / NCC ---------- */
export async function saveCustomer(_: ActionState, f: FormData): Promise<ActionState> {
  const isAdmin = (await requireUser()).role === "ADMIN";
  try {
    const id = s(f, "id");
    const name = s(f, "name");
    if (!name) return { error: "Nhập tên khách hàng." };
    const data = {
      name,
      phone: s(f, "phone"),
      address: s(f, "address"),
      ...(isAdmin ? { creditLimit: n(f, "creditLimit"), openingDebt: n(f, "openingDebt") } : {}),
      note: s(f, "note"),
      active: s(f, "active") !== "false",
    };
    if (id) await prisma.customer.update({ where: { id }, data: { ...data, code: s(f, "code") || undefined } });
    else await withTx(async (tx) => tx.customer.create({ data: { ...data, code: s(f, "code") || (await nextPartyCode(tx, "KH")) } }));
    refresh();
    return { ok: "Đã lưu khách hàng." };
  } catch (e) {
    return { error: errMsg(e) };
  }
}

export async function saveSupplier(_: ActionState, f: FormData): Promise<ActionState> {
  const isAdmin = (await requireUser()).role === "ADMIN";
  try {
    const id = s(f, "id");
    const name = s(f, "name");
    if (!name) return { error: "Nhập tên nhà cung cấp." };
    const data = {
      name,
      phone: s(f, "phone"),
      address: s(f, "address"),
      taxCode: s(f, "taxCode"),
      ...(isAdmin ? { openingDebt: n(f, "openingDebt") } : {}),
      note: s(f, "note"),
      active: s(f, "active") !== "false",
    };
    if (id) await prisma.supplier.update({ where: { id }, data: { ...data, code: s(f, "code") || undefined } });
    else await withTx(async (tx) => tx.supplier.create({ data: { ...data, code: s(f, "code") || (await nextPartyCode(tx, "NCC")) } }));
    refresh();
    return { ok: "Đã lưu nhà cung cấp." };
  } catch (e) {
    return { error: errMsg(e) };
  }
}

/* ---------- Đơn bán / đơn mua ---------- */
export type OrderPayload = {
  date: string;
  partyId: string;
  guestName?: string;
  items: { productId: string; quantity: number; price: number }[];
  discount?: number;
  paid: number;
  method: "CASH" | "BANK";
  dueDate: string;
  note: string;
  updateCost?: boolean;
};

export async function submitSale(p: OrderPayload): Promise<ActionState> {
  const user = await requireUser();
  let id: string;
  try {
    const settings = await getSettings();
    const sale = await createSale({
      date: parseDay(p.date),
      customerId: p.partyId || null,
      guestName: (p.guestName ?? "").trim(),
      items: p.items.map((i) => ({ productId: i.productId, quantity: Number(i.quantity), price: Number(i.price) })),
      discount: Number(p.discount ?? 0),
      paid: Number(p.paid),
      method: p.method === "BANK" ? "BANK" : "CASH",
      dueDate: optDay(p.dueDate),
      note: p.note.trim(),
      allowNegativeStock: settings.allowNegativeStock,
      userName: user.name,
    });
    id = sale.id;
  } catch (e) {
    return { error: errMsg(e) };
  }
  refresh();
  redirect(`/ban-hang/${id}`);
}

export async function cancelSaleAction(id: string) {
  await requireAdmin();
  await cancelSale(id);
  refresh();
}

export async function submitPurchase(p: OrderPayload): Promise<ActionState> {
  const user = await requireUser();
  let id: string;
  try {
    const purchase = await createPurchase({
      date: parseDay(p.date),
      supplierId: p.partyId || null,
      items: p.items.map((i) => ({ productId: i.productId, quantity: Number(i.quantity), cost: Number(i.price) })),
      paid: Number(p.paid),
      method: p.method === "BANK" ? "BANK" : "CASH",
      dueDate: optDay(p.dueDate),
      note: p.note.trim(),
      updateCost: p.updateCost !== false,
      userName: user.name,
    });
    id = purchase.id;
  } catch (e) {
    return { error: errMsg(e) };
  }
  refresh();
  redirect(`/mua-hang/${id}`);
}

export async function cancelPurchaseAction(id: string) {
  await requireAdmin();
  await cancelPurchase(id);
  refresh();
}

/* ---------- Sổ quỹ ---------- */
export async function submitCash(_: ActionState, f: FormData): Promise<ActionState> {
  const user = await requireUser();
  try {
    const type = s(f, "type") === "OUT" ? "OUT" : "IN";
    await createCashEntry({
      date: parseDay(s(f, "date")),
      type,
      amount: n(f, "amount"),
      method: s(f, "method") === "BANK" ? "BANK" : "CASH",
      category: s(f, "category"),
      customerId: s(f, "customerId") || null,
      supplierId: s(f, "supplierId") || null,
      saleId: s(f, "saleId") || null,
      purchaseId: s(f, "purchaseId") || null,
      note: s(f, "note"),
      userName: user.name,
    });
    refresh();
    return { ok: type === "IN" ? "Đã lập phiếu thu." : "Đã lập phiếu chi." };
  } catch (e) {
    return { error: errMsg(e) };
  }
}

export async function deleteCashEntry(id: string) {
  await requireAdmin();
  const e = await prisma.cashEntry.findUnique({ where: { id } });
  if (!e) return;
  // Phiếu lập cùng lúc với đơn thì phải hủy đơn; phiếu thu / trả nợ về sau thì xóa riêng được
  if (isOrderEntry(e)) throw new Error("Phiếu gắn với đơn hàng, hãy hủy đơn thay vì xóa phiếu.");
  await prisma.cashEntry.delete({ where: { id } });
  refresh();
}

/* ---------- Cài đặt ---------- */
export async function saveSettings(_: ActionState, f: FormData): Promise<ActionState> {
  await requireAdmin();
  const keys = ["shopName", "shopPhone", "shopAddress", "invoiceFooter", "expenseCategories", "incomeCategories"];
  const entries: [string, string][] = keys.map((k) => [k, s(f, k)]);
  entries.push(["allowNegativeStock", f.get("allowNegativeStock") ? "true" : "false"]);
  await prisma.$transaction(entries.map(([key, value]) => prisma.setting.upsert({ where: { key }, create: { key, value }, update: { value } })));
  refresh();
  return { ok: "Đã lưu cài đặt." };
}

export async function saveUser(_: ActionState, f: FormData): Promise<ActionState> {
  const me = await requireAdmin();
  try {
    const username = s(f, "username").toLowerCase();
    const password = s(f, "password");
    if (!/^[a-z0-9._-]{3,}$/.test(username)) return { error: "Tên đăng nhập tối thiểu 3 ký tự, không dấu, không khoảng trắng." };
    const existing = await prisma.user.findUnique({ where: { username } });
    if (!existing && password.length < 6) return { error: "Mật khẩu tối thiểu 6 ký tự." };
    const data = {
      name: s(f, "name") || username,
      role: s(f, "role") === "ADMIN" ? ("ADMIN" as const) : ("STAFF" as const),
      active: s(f, "active") !== "false",
      ...(password ? { passwordHash: await bcrypt.hash(password, 10) } : {}),
    };
    if (existing?.id === me.id && (data.role !== "ADMIN" || !data.active)) return { error: "Không thể tự khóa hoặc tự bỏ quyền Quản trị của chính mình." };
    if (existing) await prisma.user.update({ where: { username }, data });
    else await prisma.user.create({ data: { ...data, username, passwordHash: data.passwordHash! } });
    refresh();
    return { ok: existing ? "Đã cập nhật tài khoản." : "Đã tạo tài khoản." };
  } catch (e) {
    return { error: errMsg(e) };
  }
}

export async function changePassword(_: ActionState, f: FormData): Promise<ActionState> {
  const user = await requireUser();
  const current = s(f, "current");
  const next = s(f, "next");
  if (next.length < 6) return { error: "Mật khẩu mới tối thiểu 6 ký tự." };
  const u = await prisma.user.findUnique({ where: { id: user.id } });
  if (!u || !(await bcrypt.compare(current, u.passwordHash))) return { error: "Mật khẩu hiện tại không đúng." };
  await prisma.user.update({ where: { id: u.id }, data: { passwordHash: await bcrypt.hash(next, 10) } });
  return { ok: "Đã đổi mật khẩu." };
}

/* ---------- Nhập dữ liệu từ app cũ ---------- */
export async function importLegacyAction(json: string): Promise<ActionState> {
  await requireAdmin();
  try {
    const { importLegacy } = await import("@/lib/legacyImport");
    const c = await importLegacy(json);
    refresh();
    return { ok: `Đã nhập ${c.products} sản phẩm, ${c.customers} khách hàng, ${c.suppliers} nhà cung cấp, ${c.sales} đơn bán, ${c.purchases} đơn mua, ${c.cash} phiếu thu/chi.` };
  } catch (e) {
    return { error: errMsg(e) };
  }
}
