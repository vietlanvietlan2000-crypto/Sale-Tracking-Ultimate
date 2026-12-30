"use server";
import bcrypt from "bcryptjs";
import { revalidatePath } from "next/cache";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db";
import { requireAdmin, requireUser, startSession } from "@/lib/auth";
import { nextPartyCode, nextSku } from "@/lib/codes";
import { isOrderEntry, isoDay, num, parseDay } from "@/lib/format";
import { termsKey } from "@/lib/orderPrice";
import { deleteImage, uploadImage } from "@/lib/storage";
import { passwordProblem } from "@/lib/password";
import { clearAttempt, takeAttempt } from "@/lib/throttle";
import {
  addDeposit,
  addOrderShipment,
  cancelPreOrder,
  cancelPurchase,
  cancelSale,
  createCashEntry,
  createOrderQuote,
  createPreOrder,
  createPurchase,
  createSale,
  getOrderTerms,
  getSettings,
  changeEntryFund,
  createTransfer,
  removeOrderQuote,
  updatePreOrder,
  withTx,
} from "@/lib/services";
import type { CarrierOpt, PartyOpt, ProductOpt } from "@/components/OrderForm";

/** created: bản ghi vừa tạo, để màn hình tạo đơn dùng ngay. goto: trang trình duyệt cần mở tiếp. */
export type Created = { product?: ProductOpt; party?: PartyOpt; carrier?: CarrierOpt };
export type ActionState = { error?: string; ok?: string; created?: Created; goto?: string } | undefined;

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

/** Xóa ảnh khỏi kho, trừ khi còn sản phẩm hoặc bảng tính giá dùng link này */
async function dropImage(imageUrl: string) {
  const used = await Promise.all([prisma.product.count({ where: { imageUrl } }), prisma.orderQuote.count({ where: { imageUrl } })]);
  if (!used.some(Boolean)) await deleteImage(imageUrl);
}

/* ---------- Sản phẩm ---------- */
export async function saveProduct(_: ActionState, f: FormData): Promise<ActionState> {
  const isAdmin = (await requireUser()).role === "ADMIN";
  let uploaded = "";
  try {
    const id = s(f, "id");
    const name = s(f, "name");
    if (!name) return { error: "Nhập tên sản phẩm." };
    const sku = s(f, "sku");
    const oldImage = id ? (await prisma.product.findUnique({ where: { id }, select: { imageUrl: true } }))?.imageUrl : null;
    const file = f.get("image");
    if (file instanceof File && file.size > 0) uploaded = await uploadImage(file);
    const data = {
      name,
      barcode: s(f, "barcode") || null,
      category: s(f, "category"),
      unit: s(f, "unit") || "cái",
      // Nhân viên không được đặt giá vốn, và chỉ đặt giá bán khi tạo sản phẩm mới
      ...(isAdmin ? { cost: n(f, "cost") } : {}),
      ...(isAdmin || !id ? { price: n(f, "price") } : {}),
      minStock: n(f, "minStock"),
      imageUrl: uploaded || s(f, "imageUrl") || null,
      active: s(f, "active") !== "false",
    };
    let created: Created | undefined;
    if (id) await withTx(async (tx) => tx.product.update({ where: { id }, data: { ...data, sku: sku || (await nextSku(tx)) } }));
    else {
      const p = await withTx(async (tx) => tx.product.create({ data: { ...data, sku: sku || (await nextSku(tx)), stock: isAdmin ? n(f, "stock") : 0 } }));
      // cost là giá nhập vừa gõ, chỉ để điền vào dòng của đơn mua; giá vốn trong kho do đơn mua cập nhật
      created = { product: { id: p.id, sku: p.sku, barcode: p.barcode, name: p.name, unit: p.unit, price: num(p.price), cost: n(f, "cost"), stock: num(p.stock), imageUrl: p.imageUrl } };
    }
    // Đã thay ảnh: dọn ảnh cũ khỏi kho, trừ khi còn sản phẩm khác dùng chung link
    if (oldImage && oldImage !== data.imageUrl) await dropImage(oldImage);
    refresh();
    return { ok: "Đã lưu sản phẩm.", created };
  } catch (e) {
    // Không lưu được sản phẩm (ví dụ trùng mã) thì không để ảnh vừa tải nằm thừa trong kho
    if (uploaded) await deleteImage(uploaded);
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
    let created: Created | undefined;
    if (id) await prisma.customer.update({ where: { id }, data: { ...data, code: s(f, "code") || undefined } });
    else {
      const c = await withTx(async (tx) => tx.customer.create({ data: { ...data, code: s(f, "code") || (await nextPartyCode(tx, "KH")) } }));
      created = { party: { id: c.id, code: c.code, name: c.name, phone: c.phone, debt: num(c.openingDebt) } };
    }
    refresh();
    return { ok: "Đã lưu khách hàng.", created };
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
    let created: Created | undefined;
    if (id) await prisma.supplier.update({ where: { id }, data: { ...data, code: s(f, "code") || undefined } });
    else {
      const c = await withTx(async (tx) => tx.supplier.create({ data: { ...data, code: s(f, "code") || (await nextPartyCode(tx, "NCC")) } }));
      created = { party: { id: c.id, code: c.code, name: c.name, phone: c.phone, debt: num(c.openingDebt) } };
    }
    refresh();
    return { ok: "Đã lưu nhà cung cấp.", created };
  } catch (e) {
    return { error: errMsg(e) };
  }
}

/* ---------- Đối tác vận chuyển ---------- */
export async function saveCarrier(_: ActionState, f: FormData): Promise<ActionState> {
  await requireAdmin();
  try {
    const id = s(f, "id");
    const name = s(f, "name");
    if (!name) return { error: "Nhập tên đối tác vận chuyển." };
    const data = {
      name,
      contact: s(f, "contact"),
      phone: s(f, "phone"),
      address: s(f, "address"),
      note: s(f, "note"),
      active: s(f, "active") !== "false",
      ...(f.has("openingDebt") ? { openingDebt: n(f, "openingDebt") } : {}),
    };
    let created: Created | undefined;
    if (id) await prisma.carrier.update({ where: { id }, data: { ...data, code: s(f, "code") || undefined } });
    else {
      const c = await withTx(async (tx) => tx.carrier.create({ data: { ...data, code: s(f, "code") || (await nextPartyCode(tx, "VC")) } }));
      created = { carrier: { id: c.id, name: c.name, code: c.code } };
    }
    refresh();
    return { ok: "Đã lưu đối tác vận chuyển.", created };
  } catch (e) {
    return { error: errMsg(e) };
  }
}

/** Thêm phí vận chuyển cho đơn đã lưu */
export async function addShipment(_: ActionState, f: FormData): Promise<ActionState> {
  const user = await requireUser();
  try {
    await addOrderShipment({ saleId: s(f, "saleId") || null, purchaseId: s(f, "purchaseId") || null, carrierId: s(f, "carrierId"), fee: n(f, "fee"), fund: s(f, "fund"), today: parseDay(isoDay()), userName: user.name });
    refresh();
    return { ok: "Đã thêm phí vận chuyển." };
  } catch (e) {
    return { error: errMsg(e) };
  }
}

export async function deleteShipment(id: string) {
  await requireAdmin();
  await prisma.shipment.deleteMany({ where: { id } });
  refresh();
}

/* ---------- Đơn bán / đơn mua ---------- */
export type OrderPayload = {
  date: string;
  partyId: string;
  guestName?: string;
  items: { productId: string; quantity: number; price: number }[];
  discount?: number;
  paid: number;
  /** "CASH" hoặc mã tài khoản ngân hàng */
  method: string;
  /** Đơn đặt trước: ngày dự kiến hàng về */
  dueDate: string;
  note: string;
  updateCost?: boolean;
  /** Đơn đặt trước được chuyển thành đơn bán này */
  preOrderId?: string;
  /** Trang tạo đơn mở từ bản cũ của app không gửi mục này */
  shipments?: { carrierId: string; fee: number; /** Để trống: chưa trả, ghi nợ đối tác */ fund?: string }[];
};

const shipmentsOf = (p: OrderPayload) => (p.shipments ?? []).map((x) => ({ carrierId: String(x.carrierId), fee: Number(x.fee), fund: String(x.fund ?? "") }));

export async function submitSale(p: OrderPayload): Promise<ActionState> {
  const user = await requireUser();
  try {
    const settings = await getSettings();
    const sale = await createSale({
      date: parseDay(p.date),
      customerId: p.partyId || null,
      guestName: (p.guestName ?? "").trim(),
      items: p.items.map((i) => ({ productId: i.productId, quantity: Number(i.quantity), price: Number(i.price) })),
      discount: Number(p.discount ?? 0),
      paid: Number(p.paid),
      fund: String(p.method ?? "CASH"),
      dueDate: optDay(p.dueDate),
      note: p.note.trim(),
      allowNegativeStock: settings.allowNegativeStock,
      shipments: shipmentsOf(p),
      preOrderId: p.preOrderId ? String(p.preOrderId) : null,
      userName: user.name,
    });
    return { goto: `/ban-hang/${sale.id}` };
  } catch (e) {
    return { error: errMsg(e) };
  }
}

export async function cancelSaleAction(id: string) {
  await requireAdmin();
  await cancelSale(id);
  refresh();
}

/* ---------- Đơn đặt trước ---------- */
export async function submitPreOrder(p: OrderPayload): Promise<ActionState> {
  const user = await requireUser();
  try {
    const pre = await createPreOrder({
      date: parseDay(p.date),
      customerId: p.partyId || null,
      guestName: (p.guestName ?? "").trim(),
      items: p.items.map((i) => ({ productId: i.productId, quantity: Number(i.quantity), price: Number(i.price) })),
      discount: Number(p.discount ?? 0),
      deposit: Number(p.paid),
      fund: String(p.method ?? "CASH"),
      expectedAt: optDay(p.dueDate),
      note: p.note.trim(),
      userName: user.name,
    });
    return { goto: `/dat-hang/${pre.id}` };
  } catch (e) {
    return { error: errMsg(e) };
  }
}

export async function savePreOrder(_: ActionState, f: FormData): Promise<ActionState> {
  await requireUser();
  try {
    await updatePreOrder(s(f, "id"), { expectedAt: optDay(s(f, "expectedAt")), note: s(f, "note") });
    refresh();
    return { ok: "Đã lưu đơn đặt." };
  } catch (e) {
    return { error: errMsg(e) };
  }
}

export async function submitDeposit(_: ActionState, f: FormData): Promise<ActionState> {
  const user = await requireUser();
  try {
    await addDeposit(s(f, "id"), { date: parseDay(s(f, "date")), amount: n(f, "amount"), fund: s(f, "method") || "CASH", userName: user.name });
    refresh();
    return { ok: "Đã thu tiền cọc." };
  } catch (e) {
    return { error: errMsg(e) };
  }
}

export async function cancelPreOrderAction(_: ActionState, f: FormData): Promise<ActionState> {
  const user = await requireAdmin();
  try {
    await cancelPreOrder(s(f, "id"), { date: parseDay(isoDay()), refund: n(f, "refund"), fund: s(f, "method") || "CASH", userName: user.name });
    refresh();
    return { ok: "Đã hủy đơn đặt." };
  } catch (e) {
    return { error: errMsg(e) };
  }
}

export async function submitPurchase(p: OrderPayload): Promise<ActionState> {
  const user = await requireUser();
  try {
    const purchase = await createPurchase({
      date: parseDay(p.date),
      supplierId: p.partyId || null,
      items: p.items.map((i) => ({ productId: i.productId, quantity: Number(i.quantity), cost: Number(i.price) })),
      paid: Number(p.paid),
      fund: String(p.method ?? "CASH"),
      dueDate: optDay(p.dueDate),
      note: p.note.trim(),
      updateCost: p.updateCost !== false,
      shipments: shipmentsOf(p),
      userName: user.name,
    });
    return { goto: `/mua-hang/${purchase.id}` };
  } catch (e) {
    return { error: errMsg(e) };
  }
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
      fund: s(f, "method") || "CASH",
      category: s(f, "category"),
      customerId: s(f, "customerId") || null,
      supplierId: s(f, "supplierId") || null,
      carrierId: s(f, "carrierId") || null,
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
  const e = await prisma.cashEntry.findUnique({ where: { id }, include: { preOrder: { select: { status: true } } } });
  if (!e) return;
  // Phiếu lập cùng lúc với đơn thì phải hủy đơn; phiếu thu / trả nợ về sau thì xóa riêng được
  if (isOrderEntry(e)) throw new Error("Phiếu gắn với đơn hàng, hãy hủy đơn thay vì xóa phiếu.");
  // Chuyển quỹ gồm hai phiếu, xóa cả hai để tổng tiền không lệch
  await prisma.cashEntry.deleteMany({ where: e.transferId ? { transferId: e.transferId } : { id } });
  refresh();
}

export async function submitTransfer(_: ActionState, f: FormData): Promise<ActionState> {
  const user = await requireUser();
  try {
    await createTransfer({ date: parseDay(s(f, "date")), from: s(f, "from"), to: s(f, "to"), amount: n(f, "amount"), note: s(f, "note"), userName: user.name });
    refresh();
    return { ok: "Đã chuyển quỹ." };
  } catch (e) {
    return { error: errMsg(e) };
  }
}

export async function moveCashEntry(_: ActionState, f: FormData): Promise<ActionState> {
  await requireAdmin();
  try {
    await changeEntryFund(s(f, "id"), s(f, "method"));
    refresh();
    return { ok: "Đã đổi quỹ." };
  } catch (e) {
    return { error: errMsg(e) };
  }
}

export async function saveBankAccount(_: ActionState, f: FormData): Promise<ActionState> {
  await requireAdmin();
  try {
    const id = s(f, "id");
    const bankName = s(f, "bankName");
    const accountNumber = s(f, "accountNumber").replace(/[\s.-]/g, "");
    if (!bankName) return { error: "Nhập tên ngân hàng." };
    if (!/^[0-9A-Za-z]{4,30}$/.test(accountNumber)) return { error: "Số tài khoản chỉ gồm chữ số và chữ cái, từ 4 ký tự." };
    const data = {
      bankName,
      accountNumber,
      name: s(f, "name") || `${bankName} ${accountNumber.slice(-4)}`,
      holder: s(f, "holder"),
      openingBalance: n(f, "openingBalance"),
      note: s(f, "note"),
      active: s(f, "active") !== "false",
    };
    const same = await prisma.bankAccount.findFirst({ where: { id: { not: id }, accountNumber, bankName: { equals: bankName, mode: "insensitive" } } });
    if (same) return { error: "Tài khoản này đã có trong danh sách." };
    if (id) await prisma.bankAccount.update({ where: { id }, data });
    else await prisma.bankAccount.create({ data });
    refresh();
    return { ok: "Đã lưu tài khoản ngân hàng." };
  } catch (e) {
    return { error: errMsg(e) };
  }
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
    const problem = !existing || password ? passwordProblem(password, username) : null;
    if (problem) return { error: problem };
    const data = {
      name: s(f, "name") || username,
      role: s(f, "role") === "ADMIN" ? ("ADMIN" as const) : ("STAFF" as const),
      active: s(f, "active") !== "false",
      ...(password ? { passwordHash: await bcrypt.hash(password, 10) } : {}),
    };
    if (existing?.id === me.id && (data.role !== "ADMIN" || !data.active)) return { error: "Không thể tự khóa hoặc tự bỏ quyền Quản trị của chính mình." };
    if (existing) {
      const updated = await prisma.user.update({ where: { username }, data: { ...data, ...(password ? { sessionVersion: { increment: 1 } } : {}) } });
      if (password && updated.id === me.id) await startSession(updated);
    }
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
  const problem = passwordProblem(next, user.username);
  if (problem) return { error: problem };
  const limits = [{ key: `change:${user.id}`, max: 5 }];
  const wait = await takeAttempt(limits);
  if (wait) return { error: `Nhập sai quá nhiều lần. Thử lại sau ${wait} phút.` };
  const u = await prisma.user.findUnique({ where: { id: user.id } });
  if (!u || !(await bcrypt.compare(current, u.passwordHash))) return { error: "Mật khẩu hiện tại không đúng." };
  const updated = await prisma.user.update({ where: { id: u.id }, data: { passwordHash: await bcrypt.hash(next, 10), sessionVersion: { increment: 1 } } });
  await clearAttempt(limits);
  await startSession(updated);
  return { ok: "Đã đổi mật khẩu. Các máy khác đang dùng tài khoản này đã bị đăng xuất." };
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

/* ---------- Tính giá hàng order ---------- */
/** Số không âm, không quá max; null nếu sai */
const between = (f: FormData, k: string, max: number) => {
  const v = Number(s(f, k));
  return Number.isFinite(v) && v >= 0 && v <= max ? v : null;
};

export async function saveOrderQuote(_: ActionState, f: FormData): Promise<ActionState> {
  const user = await requireUser();
  let uploaded = "";
  try {
    const name = s(f, "name").slice(0, 200);
    if (!name) return { error: "Nhập tên món hàng." };
    const priceUsd = between(f, "priceUsd", 1e6);
    const taxPct = between(f, "taxPct", 20);
    const weightKg = between(f, "weightKg", 1000);
    if (!priceUsd) return { error: "Nhập giá ở Mỹ lớn hơn 0." };
    if (taxPct === null) return { error: "Mức thuế không hợp lệ." };
    if (weightKg === null) return { error: "Cân nặng không hợp lệ." };
    const { terms } = await getOrderTerms();
    if (!terms.rate) return { error: "Chưa có tỷ giá nên chưa lưu được." };
    // Tỷ giá hoặc phí đổi trong lúc đang nhập: để người dùng xem lại giá mới rồi mới lưu
    if (s(f, "seen") !== termsKey(terms)) {
      refresh();
      return { error: "Tỷ giá hoặc phí vừa thay đổi. Xem lại giá mới rồi bấm Lưu lần nữa." };
    }
    const file = f.get("image");
    if (file instanceof File && file.size > 0) uploaded = await uploadImage(file);
    const { existed } = await createOrderQuote({ name, imageUrl: uploaded || null, priceUsd, taxPct, weightKg, rate: terms.rate, shipPerKg: terms.shipPerKg, markupPct: terms.markupPct, userId: user.id, createdBy: user.name });
    refresh();
    return { ok: existed ? "Đã lưu bảng giá. Món này đã có trong Sản phẩm & kho nên giá ở đó giữ nguyên." : "Đã lưu bảng giá và thêm món này vào Sản phẩm & kho." };
  } catch (e) {
    if (uploaded) await deleteImage(uploaded);
    return { error: errMsg(e) };
  }
}

export async function deleteOrderQuote(id: string) {
  const user = await requireUser();
  // Nhân viên chỉ xóa được bảng giá do mình lưu
  const where = { id, ...(user.role === "ADMIN" ? {} : { userId: user.id }) };
  for (const url of await removeOrderQuote(where)) await dropImage(url);
  refresh();
}

export async function saveOrderTerms(_: ActionState, f: FormData): Promise<ActionState> {
  await requireAdmin();
  const shipPerKg = between(f, "shipPerKg", 1e9);
  const rate = between(f, "rate", 1e5);
  const taxPct = between(f, "taxPct", 20);
  const markupPct = between(f, "markupPct", 1000);
  if (rate === null || (rate > 0 && rate < 1e4)) return { error: "Tỷ giá phải từ 10.000 đến 100.000 đồng, hoặc để trống." };
  if (shipPerKg === null || taxPct === null || markupPct === null) return { error: "Có ô nhập chưa đúng." };
  const entries = Object.entries({ orderShipPerKg: shipPerKg, orderUsdRate: rate, orderTaxPct: taxPct, orderMarkupPct: markupPct });
  await prisma.$transaction(entries.map(([key, v]) => prisma.setting.upsert({ where: { key }, create: { key, value: String(v) }, update: { value: String(v) } })));
  refresh();
  return { ok: "Đã lưu mức tính giá." };
}
