import OrderForm from "@/components/OrderForm";
import { PageHeader } from "@/components/ui";
import { requireUser } from "@/lib/auth";
import { isoDay } from "@/lib/format";
import { getI18n } from "@/lib/i18n-server";
import { bankAccountOptions, customerOptions, productCategories, productOptions } from "@/lib/options";
import { storageEnabled } from "@/lib/storage";
import { submitPreOrder } from "../../actions";

/** ?sp=<mã sản phẩm>: thêm sẵn sản phẩm này, dùng khi bấm Đặt trước ở trang Tính giá order */
export default async function NewPreOrderPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const { t } = await getI18n();
  const { sp } = await searchParams;
  const [user, products, parties, categories, accounts] = await Promise.all([requireUser(), productOptions(), customerOptions(), productCategories(), bankAccountOptions()]);
  const first = products.find((p) => p.id === sp);
  return (
    <>
      <PageHeader title={t("Tạo đơn đặt trước")} subtitle={t("Cho khách đặt hàng chưa về hoặc đã hết. Chưa trừ kho cho tới khi giao hàng.")} />
      <OrderForm mode="preorder" products={products.map((p) => ({ ...p, cost: 0 }))} parties={parties} carriers={[]} accounts={accounts} categories={categories} isAdmin={user.role === "ADMIN"} allowNegativeStock uploads={storageEnabled()} today={isoDay()} submit={submitPreOrder} start={first && { lines: [{ productId: first.id, quantity: 1, price: null }] }} />
    </>
  );
}
