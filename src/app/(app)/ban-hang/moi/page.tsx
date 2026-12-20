import OrderForm from "@/components/OrderForm";
import { PageHeader } from "@/components/ui";
import { requireUser } from "@/lib/auth";
import { isoDay } from "@/lib/format";
import { getI18n } from "@/lib/i18n-server";
import { bankAccountOptions, carrierOptions, customerOptions, productCategories, productOptions } from "@/lib/options";
import { getSettings } from "@/lib/services";
import { storageEnabled } from "@/lib/storage";
import { submitSale } from "../../actions";

export default async function NewSalePage() {
  const { t } = await getI18n();
  const [user, products, parties, carriers, categories, settings, accounts] = await Promise.all([requireUser(), productOptions(), customerOptions(), carrierOptions(), productCategories(), getSettings(), bankAccountOptions()]);
  return (
    <>
      <PageHeader title={t("Tạo đơn bán")} />
      <OrderForm mode="sale" products={products.map((p) => ({ ...p, cost: 0 }))} parties={parties} carriers={carriers} accounts={accounts} categories={categories} isAdmin={user.role === "ADMIN"} allowNegativeStock={settings.allowNegativeStock} uploads={storageEnabled()} today={isoDay()} submit={submitSale} />
    </>
  );
}
