import "server-only";
import { randomUUID } from "node:crypto";
import { Prisma, type CashEntry, type PayMethod } from "@prisma/client";
import { allocatePayments } from "./allocate";
import { prisma } from "./db";
import { nextCode, nextSku } from "./codes";
import { CARRIER_PAY, CARRIER_REFUND, DEPOSIT, DEPOSIT_REFUND, TRANSFER, money, num } from "./format";
import { CA_TAX, orderPrice, type OrderTerms, type QuoteInput } from "./orderPrice";
import { vietcombankUsd } from "./usdRate";

type Tx = Prisma.TransactionClient;
type Num = Parameters<typeof num>[0];

/** Chạy giao dịch, thử lại nếu trùng mã chứng từ do hai người lưu cùng lúc */
export async function withTx<T>(fn: (tx: Tx) => Promise<T>): Promise<T> {
  for (let attempt = 0; ; attempt++) {
    try {
      return await prisma.$transaction(fn, { isolationLevel: "Serializable", timeout: 20000 });
    } catch (e) {
      const retry =
        e instanceof Prisma.PrismaClientKnownRequestError && (e.code === "P2002" || e.code === "P2034");
      if (!retry || attempt >= 3) throw e;
    }
  }
}

/** Nơi tiền vào hoặc ra: "CASH", mã một tài khoản ngân hàng, hoặc "BANK" khi cửa hàng chưa khai báo tài khoản nào */
async function resolveFund(tx: Tx, fund: string): Promise<{ method: PayMethod; bankAccountId: string | null }> {
  if (fund === "CASH") return { method: "CASH", bankAccountId: null };
  if (!fund || fund === "BANK") {
    if (await tx.bankAccount.count({ where: { active: true } })) throw new Error("Hãy chọn tài khoản ngân hàng.");
    return { method: "BANK", bankAccountId: null };
  }
  const account = await tx.bankAccount.findUnique({ where: { id: fund } });
  if (!account?.active) throw new Error("Tài khoản ngân hàng không tồn tại hoặc đã ngừng dùng.");
  return { method: "BANK", bankAccountId: account.id };
}

export type LineInput = { productId: string; quantity: number; price: number };

/** Một đối tác vận chuyển của đơn và phí phải trả họ. `fund`: quỹ chi tiền trả luôn (xem resolveFund), để trống thì ghi nợ đối tác. */
export type ShipmentInput = { carrierId: string; fee: number; fund: string };

/** Ghi phí vận chuyển cho đơn, lập luôn phiếu chi nếu có chọn quỹ. Phí là chi phí của cửa hàng: không cộng vào tổng tiền của khách, của NCC hay giá vốn. */
async function addShipments(tx: Tx, order: { saleId: string } | { purchaseId: string }, shipments: ShipmentInput[], paidBy: { orderCode: string; date: Date; userName: string }) {
  if (!shipments.length) return;
  for (const s of shipments) {
    if (!s.carrierId) throw new Error("Hãy chọn đối tác vận chuyển.");
    if (!(s.fee > 0)) throw new Error("Phí vận chuyển phải lớn hơn 0.");
  }
  const ids = [...new Set(shipments.map((s) => s.carrierId))];
  if ((await tx.carrier.count({ where: { id: { in: ids }, active: true } })) !== ids.length) throw new Error("Đối tác vận chuyển không tồn tại hoặc đã ngừng hợp tác.");
  const { orderCode, date, userName } = paidBy;
  for (const s of shipments) {
    const shipment = await tx.shipment.create({ data: { ...order, carrierId: s.carrierId, fee: s.fee, createdBy: userName } });
    if (!s.fund) continue;
    // Không gắn saleId / purchaseId: đó là tiền khách trả hoặc trả NCC, còn đây là tiền trả đối tác vận chuyển
    await tx.cashEntry.create({
      data: {
        code: await nextCode(tx, "PC", date),
        date,
        type: "OUT",
        amount: s.fee,
        ...(await resolveFund(tx, s.fund)),
        category: CARRIER_PAY,
        carrierId: s.carrierId,
        shipmentId: shipment.id,
        note: `Phí vận chuyển đơn ${orderCode}`,
        createdBy: userName,
      },
    });
  }
}

/** Thêm phí vận chuyển cho đơn đã lưu; trả luôn thì phiếu chi ghi ngày `today` */
export async function addOrderShipment(input: ShipmentInput & { saleId: string | null; purchaseId: string | null; today: Date; userName: string }) {
  return withTx(async (tx) => {
    const order = input.saleId ? await tx.sale.findUnique({ where: { id: input.saleId } }) : input.purchaseId ? await tx.purchase.findUnique({ where: { id: input.purchaseId } }) : null;
    if (order?.status !== "COMPLETED") throw new Error("Không thể thêm phí vận chuyển cho đơn này.");
    await addShipments(tx, input.saleId ? { saleId: order.id } : { purchaseId: order.id }, [input], { orderCode: order.code, date: input.today, userName: input.userName });
  });
}

/** Phí vận chuyển của các đơn chưa hủy, có thể lọc theo ngày của đơn */
export const liveShipment = (date?: { gte: Date; lt: Date }) => {
  const order = { status: "COMPLETED" as const, ...(date ? { date } : {}) };
  return { OR: [{ sale: order }, { purchase: order }] };
};

export type SaleInput = {
  date: Date;
  customerId: string | null;
  guestName: string;
  items: LineInput[];
  discount: number;
  paid: number;
  /** Xem resolveFund */
  fund: string;
  dueDate: Date | null;
  note: string;
  allowNegativeStock: boolean;
  shipments: ShipmentInput[];
  /** Đơn đặt trước được chuyển thành đơn bán này. `paid` khi đó là tiền trả thêm, chưa gồm tiền đã cọc. */
  preOrderId?: string | null;
  userName: string;
};

/** Kiểm tra từng dòng và cộng tiền hàng; `empty`: thông báo khi chưa có dòng nào */
function orderTotals(items: LineInput[], inputDiscount: number, empty: string) {
  if (!items.length) throw new Error(empty);
  for (const i of items) {
    if (!(i.quantity > 0)) throw new Error("Số lượng phải lớn hơn 0.");
    if (!(i.price >= 0)) throw new Error("Đơn giá không hợp lệ.");
  }
  const subtotal = items.reduce((s, i) => s + i.quantity * i.price, 0);
  const discount = Math.min(Math.max(inputDiscount || 0, 0), subtotal);
  return { subtotal, discount, total: subtotal - discount };
}

export async function createSale(input: SaleInput) {
  const { subtotal, discount, total } = orderTotals(input.items, input.discount, "Đơn bán phải có ít nhất một sản phẩm.");
  if (!(input.paid >= 0)) throw new Error("Số tiền thanh toán không hợp lệ.");

  return withTx(async (tx) => {
    let deposit = 0;
    if (input.preOrderId) {
      const pre = await tx.preOrder.findUnique({ where: { id: input.preOrderId } });
      if (pre?.status !== "OPEN") throw new Error("Đơn đặt này đã giao hoặc đã hủy.");
      deposit = await depositOf(tx, pre.id);
      if (deposit > total) throw new Error("Tiền khách đã cọc lớn hơn tổng đơn. Hãy kiểm tra lại số lượng và giá.");
    }
    const paid = cents(input.paid + deposit);
    if (paid > cents(total)) throw new Error("Số tiền khách trả lớn hơn tổng đơn.");
    if (!input.customerId && paid < cents(total)) throw new Error("Khách lẻ phải thanh toán đủ. Hãy chọn khách hàng để ghi nợ.");
    const products = await tx.product.findMany({ where: { id: { in: input.items.map((i) => i.productId) } } });
    const byId = new Map(products.map((p) => [p.id, p]));
    const need = new Map<string, number>();
    for (const i of input.items) {
      if (!byId.has(i.productId)) throw new Error("Có sản phẩm không tồn tại.");
      need.set(i.productId, (need.get(i.productId) ?? 0) + i.quantity);
    }
    if (!input.allowNegativeStock) {
      for (const [pid, q] of need) {
        const p = byId.get(pid)!;
        if (num(p.stock) < q) throw new Error(`"${p.name}" chỉ còn ${num(p.stock)} ${p.unit} trong kho.`);
      }
    }

    const code = await nextCode(tx, "BH", input.date);
    const sale = await tx.sale.create({
      data: {
        code,
        date: input.date,
        customerId: input.customerId,
        guestName: input.guestName,
        subtotal,
        discount,
        total,
        dueDate: input.dueDate,
        note: input.note,
        createdBy: input.userName,
        items: {
          create: input.items.map((i) => ({
            productId: i.productId,
            quantity: i.quantity,
            price: i.price,
            cost: byId.get(i.productId)!.cost,
          })),
        },
      },
    });
    await addShipments(tx, { saleId: sale.id }, input.shipments, { orderCode: code, date: input.date, userName: input.userName });
    for (const [pid, q] of need) {
      await tx.product.update({ where: { id: pid }, data: { stock: { decrement: q } } });
    }
    if (input.paid > 0) {
      await tx.cashEntry.create({
        data: {
          code: await nextCode(tx, "PT", input.date),
          date: input.date,
          type: "IN",
          amount: input.paid,
          ...(await resolveFund(tx, input.fund)),
          category: "Bán hàng",
          customerId: input.customerId,
          saleId: sale.id,
          note: `Thu tiền đơn ${code}`,
          createdBy: input.userName,
        },
      });
    }
    if (input.preOrderId) {
      await tx.preOrder.update({ where: { id: input.preOrderId }, data: { status: "DONE", saleId: sale.id } });
      // Từ đây tiền cọc là tiền khách trả cho đơn bán, nên mới tính vào công nợ của khách
      await tx.cashEntry.updateMany({ where: { preOrderId: input.preOrderId }, data: { saleId: sale.id, customerId: input.customerId } });
    }
    return sale;
  });
}

const cents = (v: number) => Math.round(v * 100);

/** Tiền cọc còn giữ của một đơn đặt trước */
async function depositOf(tx: Tx, preOrderId: string) {
  const groups = await tx.cashEntry.groupBy({ by: ["type"], where: { preOrderId }, _sum: { amount: true } });
  return groups.reduce((s, g) => s + (g.type === "IN" ? 1 : -1) * num(g._sum.amount), 0);
}

async function addDepositEntry(tx: Tx, pre: { id: string; code: string }, input: { date: Date; amount: number; fund: string; userName: string }, refund = false) {
  await tx.cashEntry.create({
    data: {
      code: await nextCode(tx, refund ? "PC" : "PT", input.date),
      date: input.date,
      type: refund ? "OUT" : "IN",
      amount: input.amount,
      ...(await resolveFund(tx, input.fund)),
      category: refund ? DEPOSIT_REFUND : DEPOSIT,
      preOrderId: pre.id,
      note: `${refund ? "Trả lại cọc" : "Tiền cọc"} đơn đặt ${pre.code}`,
      createdBy: input.userName,
    },
  });
}

export type PreOrderInput = Pick<SaleInput, "date" | "customerId" | "guestName" | "items" | "discount" | "fund" | "note" | "userName"> & { deposit: number; expectedAt: Date | null };

/** Ghi đơn đặt trước: không trừ kho, chưa tính doanh thu hay công nợ. Tiền cọc vào sổ quỹ ngay. */
export async function createPreOrder(input: PreOrderInput) {
  const { subtotal, discount, total } = orderTotals(input.items, input.discount, "Đơn đặt phải có ít nhất một sản phẩm.");
  if (!input.customerId && !input.guestName) throw new Error("Hãy chọn khách hàng hoặc nhập tên người đặt.");
  if (!(input.deposit >= 0)) throw new Error("Số tiền cọc không hợp lệ.");
  if (cents(input.deposit) > cents(total)) throw new Error("Tiền cọc không được lớn hơn tổng đơn.");
  return withTx(async (tx) => {
    const ids = [...new Set(input.items.map((i) => i.productId))];
    if ((await tx.product.count({ where: { id: { in: ids } } })) !== ids.length) throw new Error("Có sản phẩm không tồn tại.");
    const { date, customerId, expectedAt, note, userName } = input;
    const pre = await tx.preOrder.create({
      data: {
        code: await nextCode(tx, "DH", date),
        date,
        customerId,
        guestName: customerId ? "" : input.guestName,
        subtotal,
        discount,
        total,
        expectedAt,
        note,
        createdBy: userName,
        items: { create: input.items.map(({ productId, quantity, price }) => ({ productId, quantity, price })) },
      },
    });
    if (input.deposit > 0) await addDepositEntry(tx, pre, { ...input, amount: input.deposit });
    return pre;
  });
}

async function openPreOrder(tx: Tx, id: string) {
  const pre = await tx.preOrder.findUnique({ where: { id } });
  if (pre?.status !== "OPEN") throw new Error("Đơn đặt này đã giao hoặc đã hủy.");
  return pre;
}

/** Khách cọc thêm */
export async function addDeposit(id: string, input: { date: Date; amount: number; fund: string; userName: string }) {
  if (!(input.amount > 0)) throw new Error("Số tiền phải lớn hơn 0.");
  return withTx(async (tx) => {
    const pre = await openPreOrder(tx, id);
    if (cents(input.amount + (await depositOf(tx, id))) > cents(num(pre.total))) throw new Error("Tiền cọc không được lớn hơn tổng đơn.");
    await addDepositEntry(tx, pre, input);
  });
}

export async function updatePreOrder(id: string, data: { expectedAt: Date | null; note: string }) {
  return withTx(async (tx) => {
    await openPreOrder(tx, id);
    await tx.preOrder.update({ where: { id }, data });
  });
}

/** Hủy đơn đặt. `refund`: tiền cọc trả lại khách; phần còn lại cửa hàng giữ, vẫn nằm trong quỹ. */
export async function cancelPreOrder(id: string, input: { date: Date; refund: number; fund: string; userName: string }) {
  if (!(input.refund >= 0)) throw new Error("Số tiền hoàn cọc không hợp lệ.");
  return withTx(async (tx) => {
    const pre = await openPreOrder(tx, id);
    if (cents(input.refund) > cents(await depositOf(tx, id))) throw new Error("Số tiền trả lại lớn hơn tiền khách đã cọc.");
    if (input.refund > 0) await addDepositEntry(tx, pre, { ...input, amount: input.refund }, true);
    await tx.preOrder.update({ where: { id }, data: { status: "CANCELLED" } });
  });
}

/** Hủy đơn bán: trả hàng về kho, xóa các phiếu thu và phiếu chi phí vận chuyển của đơn. Đơn chuyển từ đơn đặt thì đơn đặt mở lại, giữ nguyên tiền cọc. */
export async function cancelSale(id: string) {
  return withTx(async (tx) => {
    const sale = await tx.sale.findUnique({ where: { id }, include: { items: true } });
    if (!sale) throw new Error("Không tìm thấy đơn bán.");
    if (sale.status === "CANCELLED") return sale;
    for (const i of sale.items) {
      await tx.product.update({ where: { id: i.productId }, data: { stock: { increment: i.quantity } } });
    }
    const pre = await tx.preOrder.findUnique({ where: { saleId: id } });
    if (pre) {
      await tx.cashEntry.updateMany({ where: { preOrderId: pre.id }, data: { saleId: null, customerId: null } });
      await tx.preOrder.update({ where: { id: pre.id }, data: { status: "OPEN", saleId: null } });
    }
    await tx.cashEntry.deleteMany({ where: { OR: [{ saleId: id }, { shipment: { saleId: id } }] } });
    return tx.sale.update({ where: { id }, data: { status: "CANCELLED" } });
  });
}

export type PurchaseInput = {
  date: Date;
  supplierId: string | null;
  items: { productId: string; quantity: number; cost: number }[];
  paid: number;
  /** Xem resolveFund */
  fund: string;
  dueDate: Date | null;
  note: string;
  updateCost: boolean;
  shipments: ShipmentInput[];
  userName: string;
};

export async function createPurchase(input: PurchaseInput) {
  if (!input.items.length) throw new Error("Đơn mua phải có ít nhất một sản phẩm.");
  const total = input.items.reduce((s, i) => s + i.quantity * i.cost, 0);
  if (input.paid < 0 || input.paid > total) throw new Error("Số tiền thanh toán không hợp lệ.");
  if (!input.supplierId && input.paid < total) throw new Error("Hãy chọn nhà cung cấp để ghi nợ phần chưa trả.");

  return withTx(async (tx) => {
    const products = await tx.product.findMany({ where: { id: { in: input.items.map((i) => i.productId) } } });
    const byId = new Map(products.map((p) => [p.id, p]));
    for (const i of input.items) {
      if (!byId.has(i.productId)) throw new Error("Có sản phẩm không tồn tại.");
      if (!(i.quantity > 0)) throw new Error("Số lượng phải lớn hơn 0.");
      if (i.cost < 0) throw new Error("Giá nhập không hợp lệ.");
    }
    const code = await nextCode(tx, "PN", input.date);
    const purchase = await tx.purchase.create({
      data: {
        code,
        date: input.date,
        supplierId: input.supplierId,
        total,
        dueDate: input.dueDate,
        note: input.note,
        createdBy: input.userName,
        items: { create: input.items.map((i) => ({ productId: i.productId, quantity: i.quantity, cost: i.cost })) },
      },
    });
    await addShipments(tx, { purchaseId: purchase.id }, input.shipments, { orderCode: code, date: input.date, userName: input.userName });
    for (const i of input.items) {
      const p = byId.get(i.productId)!;
      if (input.updateCost) {
        // Giá vốn bình quân gia quyền
        const oldStock = Math.max(num(p.stock), 0);
        const newStock = oldStock + i.quantity;
        const avg = newStock > 0 ? (oldStock * num(p.cost) + i.quantity * i.cost) / newStock : i.cost;
        p.cost = new Prisma.Decimal(Math.round(avg));
        p.stock = new Prisma.Decimal(num(p.stock) + i.quantity);
        await tx.product.update({ where: { id: p.id }, data: { stock: { increment: i.quantity }, cost: p.cost } });
      } else {
        await tx.product.update({ where: { id: p.id }, data: { stock: { increment: i.quantity } } });
      }
    }
    if (input.paid > 0) {
      await tx.cashEntry.create({
        data: {
          code: await nextCode(tx, "PC", input.date),
          date: input.date,
          type: "OUT",
          amount: input.paid,
          ...(await resolveFund(tx, input.fund)),
          category: "Nhập hàng",
          supplierId: input.supplierId,
          purchaseId: purchase.id,
          note: `Trả tiền đơn ${code}`,
          createdBy: input.userName,
        },
      });
    }
    return purchase;
  });
}

export async function cancelPurchase(id: string) {
  return withTx(async (tx) => {
    const p = await tx.purchase.findUnique({ where: { id }, include: { items: true } });
    if (!p) throw new Error("Không tìm thấy đơn mua.");
    if (p.status === "CANCELLED") return p;
    for (const i of p.items) {
      await tx.product.update({ where: { id: i.productId }, data: { stock: { decrement: i.quantity } } });
    }
    await tx.cashEntry.deleteMany({ where: { OR: [{ purchaseId: id }, { shipment: { purchaseId: id } }] } });
    return tx.purchase.update({ where: { id }, data: { status: "CANCELLED" } });
  });
}

export type CashInput = {
  date: Date;
  type: "IN" | "OUT";
  amount: number;
  /** Xem resolveFund */
  fund: string;
  category: string;
  customerId: string | null;
  supplierId: string | null;
  carrierId?: string | null;
  /** Thu / trả nợ đích danh cho một đơn */
  saleId?: string | null;
  purchaseId?: string | null;
  note: string;
  userName: string;
};

export async function createCashEntry(input: CashInput) {
  if (!(input.amount > 0)) throw new Error("Số tiền phải lớn hơn 0.");
  if (!input.category.trim()) throw new Error("Hãy chọn loại thu/chi.");
  if (input.category.trim() === TRANSFER) throw new Error("Hãy dùng nút Chuyển quỹ để chuyển tiền giữa các quỹ.");
  const forCarrier = input.category.trim() === (input.type === "OUT" ? CARRIER_PAY : CARRIER_REFUND);
  if (forCarrier && !input.carrierId) throw new Error("Hãy chọn đối tác vận chuyển.");
  return withTx(async (tx) => {
    let { customerId, supplierId, note } = input;
    if (input.saleId) {
      const sale = await tx.sale.findUnique({ where: { id: input.saleId } });
      if (!sale || sale.status !== "COMPLETED" || !sale.customerId || input.type !== "IN") throw new Error("Không thể thu nợ cho đơn này.");
      const remaining = remainingOf(sale.total, (await salePayments([sale.id], tx)).get(sale.id));
      if (input.amount > remaining) throw new Error(`Đơn ${sale.code} chỉ còn nợ ${money(remaining)}.`);
      customerId = sale.customerId;
      note ||= `Thu nợ đơn ${sale.code}`;
    }
    if (input.purchaseId) {
      const purchase = await tx.purchase.findUnique({ where: { id: input.purchaseId } });
      if (!purchase || purchase.status !== "COMPLETED" || !purchase.supplierId || input.type !== "OUT") throw new Error("Không thể trả nợ cho đơn này.");
      const remaining = remainingOf(purchase.total, (await purchasePayments([purchase.id], tx)).get(purchase.id));
      if (input.amount > remaining) throw new Error(`Đơn ${purchase.code} chỉ còn nợ ${money(remaining)}.`);
      supplierId = purchase.supplierId;
      note ||= `Trả nợ đơn ${purchase.code}`;
    }
    return tx.cashEntry.create({
      data: {
        code: await nextCode(tx, input.type === "IN" ? "PT" : "PC", input.date),
        date: input.date,
        type: input.type,
        amount: input.amount,
        ...(await resolveFund(tx, input.fund)),
        category: input.category.trim(),
        customerId,
        supplierId,
        // Loại khác thì không gắn đối tác, để một khoản tiền không vừa giảm nợ vừa bị tính thành chi phí
        carrierId: forCarrier ? input.carrierId : null,
        saleId: input.saleId || null,
        purchaseId: input.purchaseId || null,
        note,
        createdBy: input.userName,
      },
    });
  });
}

/** Chuyển tiền giữa hai quỹ: một phiếu chi ở quỹ đi và một phiếu thu ở quỹ đến, luôn đi cùng nhau */
export async function createTransfer(input: { date: Date; from: string; to: string; amount: number; note: string; userName: string }) {
  if (!(input.amount > 0)) throw new Error("Số tiền phải lớn hơn 0.");
  if (input.from === input.to) throw new Error("Quỹ đi và quỹ đến phải khác nhau.");
  return withTx(async (tx) => {
    const transferId = randomUUID();
    const [from, to] = [await resolveFund(tx, input.from), await resolveFund(tx, input.to)];
    const common = { date: input.date, amount: input.amount, category: TRANSFER, transferId, note: input.note, createdBy: input.userName };
    await tx.cashEntry.create({ data: { ...common, ...from, type: "OUT", code: await nextCode(tx, "PC", input.date) } });
    await tx.cashEntry.create({ data: { ...common, ...to, type: "IN", code: await nextCode(tx, "PT", input.date) } });
  });
}

/** Đổi quỹ của một phiếu đã lập; số tiền và công nợ giữ nguyên */
export async function changeEntryFund(id: string, fund: string) {
  return withTx(async (tx) => {
    const entry = await tx.cashEntry.findUnique({ where: { id } });
    if (!entry) throw new Error("Không tìm thấy phiếu.");
    if (entry.transferId) throw new Error("Phiếu chuyển quỹ thì hãy xóa và lập lại.");
    await tx.cashEntry.update({ where: { id }, data: await resolveFund(tx, fund) });
  });
}

/** Số dư từng quỹ = số dư ban đầu + thu − chi. `unassigned`: phiếu chuyển khoản chưa gắn tài khoản (null nếu không có phiếu nào). */
export async function fundBalances() {
  const [accounts, groups] = await Promise.all([
    prisma.bankAccount.findMany({ orderBy: [{ active: "desc" }, { createdAt: "asc" }] }),
    prisma.cashEntry.groupBy({ by: ["method", "bankAccountId", "type"], _sum: { amount: true } }),
  ]);
  const net = (rows: typeof groups) => rows.reduce((s, g) => s + (g.type === "IN" ? 1 : -1) * num(g._sum.amount), 0);
  const cash = net(groups.filter((g) => g.method === "CASH"));
  const loose = groups.filter((g) => g.method === "BANK" && !g.bankAccountId);
  const list = accounts.map((a) => ({ ...a, openingBalance: num(a.openingBalance), balance: num(a.openingBalance) + net(groups.filter((g) => g.bankAccountId === a.id)) }));
  const bank = list.reduce((s, a) => s + a.balance, 0) + net(loose);
  return { cash, accounts: list, unassigned: loose.length ? net(loose) : null, bank, total: cash + bank };
}

/**
 * Công nợ khách hàng = nợ đầu kỳ + tổng đơn bán (chưa hủy) − tiền đã thu từ khách
 *   (phiếu thu gắn khách) + tiền đã chi trả lại khách (phiếu chi gắn khách).
 */
export async function customerDebts(ids?: string[]) {
  const where = ids ? { id: { in: ids } } : {};
  const [customers, sales, cash] = await Promise.all([
    prisma.customer.findMany({ where, select: { id: true, openingDebt: true } }),
    prisma.sale.groupBy({ by: ["customerId"], where: { status: "COMPLETED", customerId: ids ? { in: ids } : { not: null } }, _sum: { total: true } }),
    prisma.cashEntry.groupBy({ by: ["customerId", "type"], where: { customerId: ids ? { in: ids } : { not: null } }, _sum: { amount: true } }),
  ]);
  const map = new Map<string, number>(customers.map((c) => [c.id, num(c.openingDebt)]));
  for (const s of sales) if (s.customerId) map.set(s.customerId, (map.get(s.customerId) ?? 0) + num(s._sum.total));
  for (const c of cash) {
    if (!c.customerId) continue;
    const sign = c.type === "IN" ? -1 : 1;
    map.set(c.customerId, (map.get(c.customerId) ?? 0) + sign * num(c._sum.amount));
  }
  return map;
}

/** Công nợ phải trả NCC = nợ đầu kỳ + tổng đơn mua − tiền đã chi cho NCC + tiền NCC hoàn lại */
export async function supplierDebts(ids?: string[]) {
  const where = ids ? { id: { in: ids } } : {};
  const [suppliers, purchases, cash] = await Promise.all([
    prisma.supplier.findMany({ where, select: { id: true, openingDebt: true } }),
    prisma.purchase.groupBy({ by: ["supplierId"], where: { status: "COMPLETED", supplierId: ids ? { in: ids } : { not: null } }, _sum: { total: true } }),
    prisma.cashEntry.groupBy({ by: ["supplierId", "type"], where: { supplierId: ids ? { in: ids } : { not: null } }, _sum: { amount: true } }),
  ]);
  const map = new Map<string, number>(suppliers.map((s) => [s.id, num(s.openingDebt)]));
  for (const p of purchases) if (p.supplierId) map.set(p.supplierId, (map.get(p.supplierId) ?? 0) + num(p._sum.total));
  for (const c of cash) {
    if (!c.supplierId) continue;
    const sign = c.type === "OUT" ? -1 : 1;
    map.set(c.supplierId, (map.get(c.supplierId) ?? 0) + sign * num(c._sum.amount));
  }
  return map;
}

/** Công nợ phải trả đối tác vận chuyển = nợ đầu kỳ + phí vận chuyển của các đơn chưa hủy − tiền đã trả + tiền được hoàn lại */
export async function carrierDebts(ids?: string[]) {
  const [carriers, fees, cash] = await Promise.all([
    prisma.carrier.findMany({ where: ids ? { id: { in: ids } } : {}, select: { id: true, openingDebt: true } }),
    prisma.shipment.groupBy({ by: ["carrierId"], where: { ...(ids ? { carrierId: { in: ids } } : {}), ...liveShipment() }, _sum: { fee: true } }),
    prisma.cashEntry.groupBy({ by: ["carrierId", "type"], where: { carrierId: ids ? { in: ids } : { not: null } }, _sum: { amount: true } }),
  ]);
  const map = new Map<string, number>(carriers.map((c) => [c.id, num(c.openingDebt)]));
  for (const f of fees) map.set(f.carrierId, (map.get(f.carrierId) ?? 0) + num(f._sum.fee));
  for (const c of cash) {
    if (!c.carrierId) continue;
    const sign = c.type === "OUT" ? -1 : 1;
    map.set(c.carrierId, (map.get(c.carrierId) ?? 0) + sign * num(c._sum.amount));
  }
  return map;
}

type PaidEntry = CashEntry & { bankAccount: { name: string } | null };
const withFund = { bankAccount: { select: { name: true } } };

/** Một lần thanh toán của đơn. `amount` là phần tính cho đơn này, có thể nhỏ hơn số tiền của cả phiếu. */
export type OrderPayment = { entry: PaidEntry | null; amount: number };

export const sumPaid = (payments: OrderPayment[] = []) => Math.round(payments.reduce((s, p) => s + p.amount, 0) * 100) / 100;

/** Số còn nợ của đơn */
export const remainingOf = (total: Prisma.Decimal, payments?: OrderPayment[]) => Math.round((num(total) - sumPaid(payments)) * 100) / 100;

const byDate = [{ date: "asc" as const }, { createdAt: "asc" as const }];

type PartyOrder = { id: string; partyId: string | null; total: number };
type PartyCash = { entry: PaidEntry; partyId: string | null; orderId: string | null; refund: boolean };

/** Phân bổ theo từng khách / NCC; đơn không có khách thì chỉ tính phiếu gắn trực tiếp với đơn */
function paymentsByOrder(parties: { id: string; openingDebt: Prisma.Decimal }[], orders: PartyOrder[], cash: PartyCash[]) {
  const result = new Map<string, OrderPayment[]>();
  for (const party of [...parties, null]) {
    const id = party?.id ?? null;
    const allocated = allocatePayments(
      num(party?.openingDebt),
      orders.filter((o) => o.partyId === id),
      cash.filter((c) => c.partyId === id).map((c) => ({ entry: c.entry, amount: num(c.entry.amount), orderId: c.orderId, refund: c.refund })),
    );
    for (const [orderId, payments] of allocated) {
      payments.sort((a, b) => (a.entry?.date.getTime() ?? 0) - (b.entry?.date.getTime() ?? 0) || (a.entry?.createdAt.getTime() ?? 0) - (b.entry?.createdAt.getTime() ?? 0));
      result.set(orderId, payments);
    }
  }
  return result;
}

/** Các lần thanh toán của từng đơn bán, gồm cả phần được cấn trừ từ phiếu thu nợ chung của khách */
export async function salePayments(saleIds: string[], db: Tx = prisma) {
  const asked = await db.sale.findMany({ where: { id: { in: saleIds } }, select: { customerId: true } });
  const ids = [...new Set(asked.flatMap((s) => s.customerId ?? []))];
  const scope = { OR: [{ customerId: { in: ids } }, { customerId: null, id: { in: saleIds } }] };
  const [customers, sales, cash] = await Promise.all([
    db.customer.findMany({ where: { id: { in: ids } }, select: { id: true, openingDebt: true } }),
    db.sale.findMany({ where: { status: "COMPLETED", ...scope }, orderBy: byDate, select: { id: true, customerId: true, total: true } }),
    db.cashEntry.findMany({ where: { OR: [{ customerId: { in: ids } }, { customerId: null, saleId: { in: saleIds } }] }, orderBy: byDate, include: withFund }),
  ]);
  return paymentsByOrder(
    customers,
    sales.map((s) => ({ id: s.id, partyId: s.customerId, total: num(s.total) })),
    cash.map((c) => ({ entry: c, partyId: c.customerId, orderId: c.saleId, refund: c.type === "OUT" })),
  );
}

/** Các lần thanh toán của từng đơn mua, gồm cả phần được cấn trừ từ phiếu trả nợ chung cho NCC */
export async function purchasePayments(purchaseIds: string[], db: Tx = prisma) {
  const asked = await db.purchase.findMany({ where: { id: { in: purchaseIds } }, select: { supplierId: true } });
  const ids = [...new Set(asked.flatMap((p) => p.supplierId ?? []))];
  const scope = { OR: [{ supplierId: { in: ids } }, { supplierId: null, id: { in: purchaseIds } }] };
  const [suppliers, purchases, cash] = await Promise.all([
    db.supplier.findMany({ where: { id: { in: ids } }, select: { id: true, openingDebt: true } }),
    db.purchase.findMany({ where: { status: "COMPLETED", ...scope }, orderBy: byDate, select: { id: true, supplierId: true, total: true } }),
    db.cashEntry.findMany({ where: { OR: [{ supplierId: { in: ids } }, { supplierId: null, purchaseId: { in: purchaseIds } }] }, orderBy: byDate, include: withFund }),
  ]);
  return paymentsByOrder(
    suppliers,
    purchases.map((p) => ({ id: p.id, partyId: p.supplierId, total: num(p.total) })),
    cash.map((c) => ({ entry: c, partyId: c.supplierId, orderId: c.purchaseId, refund: c.type === "IN" })),
  );
}

export async function getSettings() {
  const rows = await prisma.setting.findMany();
  const s = Object.fromEntries(rows.map((r) => [r.key, r.value]));
  return {
    shopName: s.shopName ?? "Cửa hàng của tôi",
    shopPhone: s.shopPhone ?? "",
    shopAddress: s.shopAddress ?? "",
    invoiceFooter: s.invoiceFooter ?? "Cảm ơn quý khách!",
    allowNegativeStock: s.allowNegativeStock === "true",
    expenseCategories: (s.expenseCategories ?? "Tiền thuê,Lương nhân viên,Điện nước,Vận chuyển,Marketing,Khác")
      .split(",").map((x) => x.trim()).filter(Boolean),
    incomeCategories: (s.incomeCategories ?? "Góp vốn,Thu khác").split(",").map((x) => x.trim()).filter(Boolean),
  };
}

const sameName = (name: string) => name.normalize("NFC").replace(/\s+/g, " ").trim().toLowerCase();

/** Lưu bảng tính giá và đưa món đó vào danh mục sản phẩm (tồn kho 0). Tên đã có thì dùng sản phẩm đó, không sửa giá của nó. */
export async function createOrderQuote(input: QuoteInput & { name: string; imageUrl: string | null; userId: string; createdBy: string }) {
  return withTx(async (tx) => {
    const key = sameName(input.name);
    const known = (await tx.product.findMany({ where: { active: true }, orderBy: { createdAt: "asc" }, select: { id: true, name: true, imageUrl: true } })).find((p) => sameName(p.name) === key);
    let productId = known?.id;
    if (!productId) {
      const { cost, price } = orderPrice(input);
      productId = (await tx.product.create({ data: { sku: await nextSku(tx), name: input.name, category: "Hàng order", cost, price, imageUrl: input.imageUrl, fromQuote: true } })).id;
    } else if (!known!.imageUrl && input.imageUrl) await tx.product.update({ where: { id: productId }, data: { imageUrl: input.imageUrl } });
    await tx.orderQuote.create({ data: { ...input, productId } });
    return { existed: Boolean(known) };
  });
}

/** Sản phẩm do bảng tính giá tạo ra và chưa dùng vào việc gì thì xóa cùng bảng tính giá */
const unusedQuoteProduct = { fromQuote: true, stock: 0, quotes: { none: {} }, saleItems: { none: {} }, purchaseItems: { none: {} }, preOrderItems: { none: {} } };

/** Xóa bảng tính giá; trả về các ảnh có thể đã hết người dùng */
export async function removeOrderQuote(where: Prisma.OrderQuoteWhereInput) {
  return withTx(async (tx) => {
    const quote = await tx.orderQuote.findFirst({ where, include: { product: { select: { imageUrl: true } } } });
    if (!quote) return [];
    await tx.orderQuote.delete({ where: { id: quote.id } });
    if (quote.productId) await tx.product.deleteMany({ where: { id: quote.productId, ...unusedQuoteProduct } });
    return [...new Set([quote.imageUrl, quote.product?.imageUrl].filter((x) => x != null))];
  });
}

/** Sắp hết hàng. Hàng order chưa nhập lần nào thì không tính, vì vốn chưa từng có trong kho. */
export const isLow = (p: { stock: Num; minStock: Num; fromQuote: boolean; _count: { purchaseItems: number } }) =>
  num(p.stock) <= num(p.minStock) && !(p.fromQuote && num(p.stock) === 0 && p._count.purchaseItems === 0);

/** Số lượng khách đang đặt trước của từng sản phẩm */
export async function preOrderedQty() {
  const rows = await prisma.preOrderItem.groupBy({ by: ["productId"], where: { preOrder: { status: "OPEN" } }, _sum: { quantity: true } });
  return new Map(rows.map((r) => [r.productId, num(r._sum.quantity)]));
}

/** Các mức tính giá hàng order đang áp dụng. rateAt: lúc đọc tỷ giá Vietcombank, chỉ có khi đang dùng tỷ giá đó. */
export async function getOrderTerms() {
  const rows = await prisma.setting.findMany({ where: { key: { startsWith: "order" } } });
  const s = Object.fromEntries(rows.map((r) => [r.key, r.value]));
  const fixedRate = num(s.orderUsdRate);
  const bank = fixedRate ? null : await vietcombankUsd();
  let rate = fixedRate || bank?.rate || 0;
  if (!rate) rate = num((await prisma.orderQuote.findFirst({ orderBy: { createdAt: "desc" }, select: { rate: true } }))?.rate);
  const terms: OrderTerms = { taxPct: num(s.orderTaxPct ?? CA_TAX), rate, shipPerKg: num(s.orderShipPerKg), markupPct: num(s.orderMarkupPct) };
  return { terms, fixedRate, rateAt: bank?.at ?? null };
}
