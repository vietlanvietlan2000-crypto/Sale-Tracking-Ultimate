import "server-only";
import { Prisma } from "@prisma/client";
import { prisma } from "./db";
import { CARRIER_PAY, DEPOSIT_REFUND, TRANSFER, num } from "./format";
import { liveShipment } from "./services";

/** Các loại phiếu chi KHÔNG phải chi phí kinh doanh (là thanh toán hàng / công nợ) */
export const NON_EXPENSE = ["Nhập hàng", "Trả nợ NCC", "Trả lại khách", CARRIER_PAY, TRANSFER, DEPOSIT_REFUND];

/** Phí vận chuyển ghi trên các đơn bán và đơn mua, tính là chi phí vào ngày của đơn dù đã trả đối tác hay chưa */
const ORDER_SHIPPING = "Vận chuyển theo đơn";

export async function profitSummary(range: { gte: Date; lt: Date }) {
  const [sales, cogs, paidOut, shipping] = await Promise.all([
    prisma.sale.aggregate({ where: { status: "COMPLETED", date: range }, _sum: { subtotal: true, discount: true, total: true }, _count: true }),
    prisma.$queryRaw<{ cogs: Prisma.Decimal | null }[]>`
      SELECT SUM(i.quantity * i.cost) AS cogs FROM "SaleItem" i JOIN "Sale" s ON s.id = i."saleId"
      WHERE s.status = 'COMPLETED' AND s.date >= ${range.gte} AND s.date < ${range.lt}`,
    prisma.cashEntry.groupBy({ by: ["category"], where: { type: "OUT", date: range, category: { notIn: NON_EXPENSE } }, _sum: { amount: true } }),
    prisma.shipment.aggregate({ where: liveShipment(range), _sum: { fee: true } }),
  ]);
  const revenue = num(sales._sum.total);
  const costOfGoods = num(cogs[0]?.cogs);
  const expenses = [...paidOut.map((e) => ({ category: e.category, amount: num(e._sum.amount) })), { category: ORDER_SHIPPING, amount: num(shipping._sum.fee) }].filter((e) => e.amount);
  const expenseTotal = expenses.reduce((s, e) => s + e.amount, 0);
  return {
    orders: sales._count,
    gross: num(sales._sum.subtotal),
    discount: num(sales._sum.discount),
    revenue,
    costOfGoods,
    grossProfit: revenue - costOfGoods,
    expenses: expenses.sort((a, b) => b.amount - a.amount),
    expenseTotal,
    netProfit: revenue - costOfGoods - expenseTotal,
  };
}

export async function dailyRevenue(range: { gte: Date; lt: Date }) {
  const rows = await prisma.$queryRaw<{ day: string; revenue: Prisma.Decimal; orders: bigint }[]>`
    SELECT to_char((date AT TIME ZONE 'UTC') AT TIME ZONE 'Asia/Ho_Chi_Minh', 'YYYY-MM-DD') AS day, SUM(total) AS revenue, COUNT(*) AS orders
    FROM "Sale" WHERE status = 'COMPLETED' AND date >= ${range.gte} AND date < ${range.lt}
    GROUP BY 1 ORDER BY 1`;
  return rows.map((r) => ({ day: r.day, revenue: num(r.revenue), orders: Number(r.orders) }));
}

export async function topProducts(range: { gte: Date; lt: Date }, limit = 10) {
  const rows = await prisma.$queryRaw<{ id: string; name: string; unit: string; qty: Prisma.Decimal; revenue: Prisma.Decimal; profit: Prisma.Decimal }[]>`
    SELECT p.id, p.name, p.unit, SUM(i.quantity) AS qty, SUM(i.quantity * i.price) AS revenue, SUM(i.quantity * (i.price - i.cost)) AS profit
    FROM "SaleItem" i JOIN "Sale" s ON s.id = i."saleId" JOIN "Product" p ON p.id = i."productId"
    WHERE s.status = 'COMPLETED' AND s.date >= ${range.gte} AND s.date < ${range.lt}
    GROUP BY p.id, p.name, p.unit ORDER BY revenue DESC LIMIT ${limit}`;
  return rows.map((r) => ({ id: r.id, name: r.name, unit: r.unit, qty: num(r.qty), revenue: num(r.revenue), profit: num(r.profit) }));
}
