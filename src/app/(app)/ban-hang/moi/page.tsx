import OrderForm from "@/components/OrderForm";
import { PageHeader } from "@/components/ui";
import { isoDay } from "@/lib/format";
import { getI18n } from "@/lib/i18n-server";
import { customerOptions, productOptions } from "@/lib/options";
import { submitSale } from "../../actions";

export default async function NewSalePage() {
  const { t } = await getI18n();
  const [products, parties] = await Promise.all([productOptions(), customerOptions()]);
  return (
    <>
      <PageHeader title={t("Tạo đơn bán")} />
      <OrderForm mode="sale" products={products.map((p) => ({ ...p, cost: 0 }))} parties={parties} today={isoDay()} submit={submitSale} />
    </>
  );
}
