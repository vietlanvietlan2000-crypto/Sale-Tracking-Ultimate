import { redirect } from "next/navigation";
import OrderForm, { type OrderStart } from "@/components/OrderForm";
import { PageHeader } from "@/components/ui";
import { requireUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { isoDay, num } from "@/lib/format";
import { getI18n } from "@/lib/i18n-server";
import { bankAccountOptions, carrierOptions, customerOptions, productCategories, productOptions } from "@/lib/options";
import { getSettings } from "@/lib/services";
import { storageEnabled } from "@/lib/storage";
import { submitSale } from "../../actions";

/** Đơn đặt trước cần chuyển thành đơn bán */
async function fromPreOrder(id: string): Promise<OrderStart> {
  const pre = await prisma.preOrder.findUnique({ where: { id }, include: { items: true, cashEntries: { select: { type: true, amount: true } } } });
  if (!pre) redirect("/dat-hang");
  if (pre.status !== "OPEN") redirect(`/dat-hang/${id}`);
  return {
    lines: pre.items.map((i) => ({ productId: i.productId, quantity: num(i.quantity), price: num(i.price) })),
    partyId: pre.customerId ?? "",
    guestName: pre.guestName,
    discount: num(pre.discount),
    note: pre.note,
    preOrder: { id, code: pre.code, deposit: pre.cashEntries.reduce((s, e) => s + (e.type === "IN" ? 1 : -1) * num(e.amount), 0) },
  };
}

/** ?dat=<mã đơn đặt trước>: chuyển đơn đặt thành đơn bán */
export default async function NewSalePage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const { t } = await getI18n();
  await requireUser();
  const { dat } = await searchParams;
  const start = typeof dat === "string" && dat ? await fromPreOrder(dat) : undefined;
  const [user, products, parties, carriers, categories, settings, accounts] = await Promise.all([requireUser(), productOptions(start?.lines.map((l) => l.productId)), customerOptions(start?.partyId), carrierOptions(), productCategories(), getSettings(), bankAccountOptions()]);
  return (
    <>
      <PageHeader title={t("Tạo đơn bán")} subtitle={start?.preOrder && t("Giao hàng cho đơn đặt {code}. Lưu xong thì đơn đặt đóng lại.", { code: start.preOrder.code })} />
      <OrderForm mode="sale" products={products.map((p) => ({ ...p, cost: 0 }))} parties={parties} carriers={carriers} accounts={accounts} categories={categories} isAdmin={user.role === "ADMIN"} allowNegativeStock={settings.allowNegativeStock} uploads={storageEnabled()} today={isoDay()} submit={submitSale} start={start} />
    </>
  );
}
