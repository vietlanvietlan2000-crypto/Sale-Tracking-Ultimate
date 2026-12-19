"use client";
import { useState } from "react";
import FormDialog, { Field } from "./FormDialog";
import { submitCash } from "@/app/(app)/actions";
import { ArrowDownLeft, ArrowUpRight } from "lucide-react";
import { useI18n } from "./I18nProvider";

type Opt = { id: string; name: string; code: string };

/** Hộp thoại lập phiếu thu / phiếu chi. Có thể khóa sẵn khách hàng hoặc NCC. */
export default function CashForm({
  type,
  categories,
  customers = [],
  suppliers = [],
  today,
  fixedCustomer,
  fixedSupplier,
  saleId,
  purchaseId,
  maxAmount,
  defaultCategory,
  defaultAmount,
  trigger,
  triggerClass,
}: {
  type: "IN" | "OUT";
  categories: string[];
  customers?: Opt[];
  suppliers?: Opt[];
  today: string;
  fixedCustomer?: Opt;
  fixedSupplier?: Opt;
  /** Thu / trả nợ đích danh cho một đơn */
  saleId?: string;
  purchaseId?: string;
  maxAmount?: number;
  defaultCategory?: string;
  defaultAmount?: number;
  trigger?: React.ReactNode;
  triggerClass?: string;
}) {
  const { t, tr } = useI18n();
  const [category, setCategory] = useState(defaultCategory ?? categories[0] ?? "");
  const isIn = type === "IN";
  const partyKind = fixedCustomer ? "customer" : fixedSupplier ? "supplier" : category === "Thu nợ khách" || category === "Trả lại khách" ? "customer" : category === "Trả nợ NCC" || category === "NCC hoàn tiền" ? "supplier" : "";
  return (
    <FormDialog
      trigger={trigger ?? (isIn ? <><ArrowDownLeft />{t("Phiếu thu")}</> : <><ArrowUpRight />{t("Phiếu chi")}</>)}
      triggerClass={triggerClass ?? (isIn ? "btn btn-primary" : "btn")}
      title={t(isIn ? "Lập phiếu thu" : "Lập phiếu chi")}
      action={submitCash}
    >
      <input type="hidden" name="type" value={type} />
      {saleId && <input type="hidden" name="saleId" value={saleId} />}
      {purchaseId && <input type="hidden" name="purchaseId" value={purchaseId} />}
      <div className="grid grid-cols-2 gap-3">
        <Field label={t("Ngày")}><input type="date" name="date" defaultValue={today} className="input" required /></Field>
        <Field label={t("Số tiền")}><input type="number" name="amount" inputMode="decimal" min={saleId || purchaseId ? 0.01 : 1} step="any" max={maxAmount} defaultValue={defaultAmount || ""} className="input text-right" required /></Field>
        <Field label={t(isIn ? "Loại thu" : "Loại chi")}>
          {fixedCustomer || fixedSupplier ? (
            <><input type="hidden" name="category" value={category} /><div className="input bg-raised">{tr(category)}</div></>
          ) : (
            <select name="category" className="input" value={category} onChange={(e) => setCategory(e.target.value)}>
              {categories.map((c) => <option key={c} value={c}>{tr(c)}</option>)}
            </select>
          )}
        </Field>
        <Field label={t("Hình thức")}>
          <select name="method" className="input"><option value="CASH">{t("Tiền mặt")}</option><option value="BANK">{t("Chuyển khoản")}</option></select>
        </Field>
        {partyKind === "customer" && (
          <Field label={t("Khách hàng")} className="col-span-2">
            {fixedCustomer ? (
              <><input type="hidden" name="customerId" value={fixedCustomer.id} /><div className="input bg-raised">{fixedCustomer.name}</div></>
            ) : (
              <select name="customerId" className="input" required>
                <option value="">{t("— Chọn khách hàng —")}</option>
                {customers.map((c) => <option key={c.id} value={c.id}>{c.name} ({c.code})</option>)}
              </select>
            )}
          </Field>
        )}
        {partyKind === "supplier" && (
          <Field label={t("Nhà cung cấp")} className="col-span-2">
            {fixedSupplier ? (
              <><input type="hidden" name="supplierId" value={fixedSupplier.id} /><div className="input bg-raised">{fixedSupplier.name}</div></>
            ) : (
              <select name="supplierId" className="input" required>
                <option value="">{t("— Chọn nhà cung cấp —")}</option>
                {suppliers.map((c) => <option key={c.id} value={c.id}>{c.name} ({c.code})</option>)}
              </select>
            )}
          </Field>
        )}
        <Field label={t("Ghi chú")} className="col-span-2"><input name="note" className="input" /></Field>
      </div>
    </FormDialog>
  );
}
