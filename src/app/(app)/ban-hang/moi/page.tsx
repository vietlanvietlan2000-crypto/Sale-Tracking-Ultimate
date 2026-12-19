import OrderForm from "@/components/OrderForm";
import { PageHeader } from "@/components/ui";
import { isoDay } from "@/lib/format";
import { customerOptions, productOptions } from "@/lib/options";
import { submitSale } from "../../actions";

export default async function NewSalePage() {
  const [products, parties] = await Promise.all([productOptions(), customerOptions()]);
  return (
    <>
      <PageHeader title="Tạo đơn bán" />
      <OrderForm mode="sale" products={products.map((p) => ({ ...p, cost: 0 }))} parties={parties} today={isoDay()} submit={submitSale} />
    </>
  );
}
