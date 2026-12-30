import type { Prisma } from "@prisma/client";
import { isoDay } from "./format";

type Tx = Prisma.TransactionClient;

/** Sinh mã chứng từ dạng BH-20261219-001, tăng dần theo ngày */
export async function nextCode(tx: Tx, kind: "BH" | "DH" | "PN" | "PT" | "PC", date: Date) {
  const prefix = `${kind}-${isoDay(date).replaceAll("-", "")}-`;
  const where = { code: { startsWith: prefix } };
  const last =
    kind === "BH"
      ? await tx.sale.findFirst({ where, orderBy: { code: "desc" }, select: { code: true } })
      : kind === "DH"
        ? await tx.preOrder.findFirst({ where, orderBy: { code: "desc" }, select: { code: true } })
      : kind === "PN"
        ? await tx.purchase.findFirst({ where, orderBy: { code: "desc" }, select: { code: true } })
        : await tx.cashEntry.findFirst({ where, orderBy: { code: "desc" }, select: { code: true } });
  const n = last ? Number(last.code.slice(prefix.length)) + 1 : 1;
  return prefix + String(n).padStart(3, "0");
}

/** Mã sản phẩm tự sinh: lớn hơn mọi mã dạng SP0001 đang có */
export async function nextSku(tx: Tx) {
  const rows = await tx.product.findMany({ where: { sku: { startsWith: "SP" } }, select: { sku: true } });
  const last = rows.reduce((max, { sku }) => Math.max(max, Number(/^SP(\d{1,9})$/.exec(sku)?.[1] ?? 0)), 0);
  return "SP" + String(last + 1).padStart(4, "0");
}

export async function nextPartyCode(tx: Tx, kind: "KH" | "NCC" | "VC") {
  const prefix = `${kind}-`;
  const last =
    kind === "KH"
      ? await tx.customer.findFirst({ where: { code: { startsWith: prefix } }, orderBy: { code: "desc" }, select: { code: true } })
      : kind === "NCC"
        ? await tx.supplier.findFirst({ where: { code: { startsWith: prefix } }, orderBy: { code: "desc" }, select: { code: true } })
        : await tx.carrier.findFirst({ where: { code: { startsWith: prefix } }, orderBy: { code: "desc" }, select: { code: true } });
  const n = last ? (Number(last.code.slice(prefix.length)) || 0) + 1 : 1;
  return prefix + String(n).padStart(4, "0");
}
