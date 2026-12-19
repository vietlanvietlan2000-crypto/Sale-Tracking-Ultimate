/** Một khoản tiền gắn với khách hàng / NCC (phiếu thu hoặc phiếu chi) */
export type PartyEntry<T> = {
  entry: T;
  amount: number;
  /** Đơn được trả đích danh; null = thu/trả nợ chung */
  orderId: string | null;
  /** true khi tiền đi ngược chiều: trả lại khách, NCC hoàn tiền */
  refund: boolean;
};

/**
 * Phân bổ tiền đã thanh toán vào từng đơn, để tổng phần còn nợ của các đơn khớp với công nợ:
 *  1. Phiếu ghi đích danh đơn nào thì trừ vào đơn đó.
 *  2. Phiếu thu/trả nợ chung (và phần trả dư) trừ nợ đầu kỳ trước, rồi tới đơn cũ nhất.
 *  3. Tiền trả lại làm giảm các khoản trả chung, tính từ phiếu mới nhất.
 * `orders` và `entries` phải được sắp theo ngày tăng dần. Khoản có entry = null là số dư trả trước đầu kỳ.
 */
export function allocatePayments<T>(openingDebt: number, orders: { id: string; total: number }[], entries: PartyEntry<T>[]) {
  // Tính bằng đơn vị 1/100 đồng để không lệch do số lẻ
  const cents = (v: number) => Math.round(v * 100);
  const left = new Map(orders.map((o) => [o.id, cents(o.total)]));
  const result = new Map<string, { entry: T | null; amount: number }[]>(orders.map((o) => [o.id, []]));
  const pay = (orderId: string, entry: T | null, available: number) => {
    const used = Math.min(available, left.get(orderId)!);
    if (used > 0) {
      left.set(orderId, left.get(orderId)! - used);
      result.get(orderId)!.push({ entry, amount: used / 100 });
    }
    return available - used;
  };

  const opening = cents(openingDebt);
  const pool: { entry: T | null; amount: number }[] = opening < 0 ? [{ entry: null, amount: -opening }] : [];
  let refunds = 0;
  for (const e of entries) {
    let amount = cents(e.amount);
    if (e.refund) {
      refunds += amount;
      continue;
    }
    if (e.orderId && left.has(e.orderId)) amount = pay(e.orderId, e.entry, amount);
    if (amount > 0) pool.push({ entry: e.entry, amount });
  }
  for (let i = pool.length - 1; i >= 0 && refunds > 0; i--) {
    const used = Math.min(refunds, pool[i].amount);
    pool[i].amount -= used;
    refunds -= used;
  }
  let openingLeft = Math.max(opening, 0);
  for (const p of pool) {
    const used = Math.min(openingLeft, p.amount);
    openingLeft -= used;
    let amount = p.amount - used;
    for (const o of orders) {
      if (amount <= 0) break;
      amount = pay(o.id, p.entry, amount);
    }
  }
  return result;
}
