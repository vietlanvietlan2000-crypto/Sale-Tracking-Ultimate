import OrderForm from "@/components/OrderForm";
import { PageHeader } from "@/components/ui";
import { isoDay } from "@/lib/format";
import { getI18n } from "@/lib/i18n-server";
import { productOptions, supplierOptions } from "@/lib/options";
import { submitPurchase } from "../../actions";

export default async function NewPurchasePage() {
  const { t } = await getI18n();
  const [products, parties] = await Promise.all([productOptions(), supplierOptions()]);
  return (
    <>
      <PageHeader title={t("Tạo đơn mua / nhập hàng")} />
      <OrderForm mode="purchase" products={products} parties={parties} today={isoDay()} submit={submitPurchase} />
    </>
  );
}
