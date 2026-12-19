import type { Prisma } from "@prisma/client";
import { isoDay } from "./format";

type Tx = Prisma.TransactionClient;

/** Sinh mã chứng từ dạng BH-20261219-001, tăng dần theo ngày */
export async function nextCode(tx: Tx, kind: "BH" | "PN" | "PT" | "PC", date: Date) {
  const prefix = `${kind}-${isoDay(date).replaceAll("-", "")}-`;
  const where = { code: { startsWith: prefix } };
  const last =
    kind === "BH"
      ? await tx.sale.findFirst({ where, orderBy: { code: "desc" }, select: { code: true } })
      : kind === "PN"
        ? await tx.purchase.findFirst({ where, orderBy: { code: "desc" }, select: { code: true } })
        : await tx.cashEntry.findFirst({ where, orderBy: { code: "desc" }, select: { code: true } });
  const n = last ? Number(last.code.slice(prefix.length)) + 1 : 1;
  return prefix + String(n).padStart(3, "0");
}

export async function nextPartyCode(tx: Tx, kind: "KH" | "NCC") {
  const prefix = `${kind}-`;
  const last =
    kind === "KH"
      ? await tx.customer.findFirst({ where: { code: { startsWith: prefix } }, orderBy: { code: "desc" }, select: { code: true } })
      : await tx.supplier.findFirst({ where: { code: { startsWith: prefix } }, orderBy: { code: "desc" }, select: { code: true } });
  const n = last ? (Number(last.code.slice(prefix.length)) || 0) + 1 : 1;
  return prefix + String(n).padStart(4, "0");
}
