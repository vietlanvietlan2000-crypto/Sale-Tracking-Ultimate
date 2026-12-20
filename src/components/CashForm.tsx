"use client";
import { useState } from "react";
import FormDialog, { Field } from "./FormDialog";
import { submitCash } from "@/app/(app)/actions";
import { ArrowDownLeft, ArrowUpRight } from "lucide-react";
import { CARRIER_PAY, CARRIER_REFUND } from "@/lib/format";
import FundSelect, { type FundOpt } from "./FundSelect";
import { useI18n } from "./I18nProvider";
import MoneyInput from "./MoneyInput";

type Opt = { id: string; name: string; code: string };

/** Hộp thoại lập phiếu thu / phiếu chi. Có thể khóa sẵn khách hàng, NCC hoặc đối tác vận chuyển. */
export default function CashForm({
  type,
  categories,
  customers = [],
  suppliers = [],
  carriers = [],
  accounts,
  today,
  fixedCustomer,
  fixedSupplier,
  fixedCarrier,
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
  carriers?: Opt[];
  /** Tài khoản ngân hàng đang dùng */
  accounts: FundOpt[];
  today: string;
  fixedCustomer?: Opt;
  fixedSupplier?: Opt;
  fixedCarrier?: Opt;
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
  const partyKind = fixedCustomer ? "customer" : fixedSupplier ? "supplier" : category === "Thu nợ khách" || category === "Trả lại khách" ? "customer" : category === "Trả nợ NCC" || category === "NCC hoàn tiền" ? "supplier" : category === CARRIER_PAY || category === CARRIER_REFUND ? "carrier" : "";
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
        <Field label={t("Số tiền")}><MoneyInput name="amount" min={saleId || purchaseId ? 0.01 : 1} max={maxAmount} defaultValue={defaultAmount} className="input" required /></Field>
        <Field label={t(isIn ? "Loại thu" : "Loại chi")}>
          {fixedCustomer || fixedSupplier || fixedCarrier ? (
            <><input type="hidden" name="category" value={category} /><div className="input bg-raised">{tr(category)}</div></>
          ) : (
            <select name="category" className="input" value={category} onChange={(e) => setCategory(e.target.value)}>
              {categories.map((c) => <option key={c} value={c}>{tr(c)}</option>)}
            </select>
          )}
        </Field>
        <Field label={t(isIn ? "Thu vào" : "Chi từ")}><FundSelect name="method" accounts={accounts} /></Field>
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
        {partyKind === "carrier" && (
          <Field label={t("Đối tác vận chuyển")} className="col-span-2">
            {fixedCarrier ? (
              <><input type="hidden" name="carrierId" value={fixedCarrier.id} /><div className="input bg-raised">{fixedCarrier.name}</div></>
            ) : (
              <select name="carrierId" className="input" required>
                <option value="">{t("— Chọn đối tác —")}</option>
                {carriers.map((c) => <option key={c.id} value={c.id}>{c.name} ({c.code})</option>)}
              </select>
            )}
          </Field>
        )}
        <Field label={t("Ghi chú")} className="col-span-2"><input name="note" className="input" /></Field>
      </div>
    </FormDialog>
  );
}
