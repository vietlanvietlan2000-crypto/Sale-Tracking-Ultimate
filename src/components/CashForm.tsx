"use client";
import { useState } from "react";
import FormDialog, { Field } from "./FormDialog";
import { submitCash } from "@/app/(app)/actions";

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
  defaultCategory?: string;
  defaultAmount?: number;
  trigger?: React.ReactNode;
  triggerClass?: string;
}) {
  const [category, setCategory] = useState(defaultCategory ?? categories[0] ?? "");
  const isIn = type === "IN";
  const partyKind = fixedCustomer ? "customer" : fixedSupplier ? "supplier" : category === "Thu nợ khách" || category === "Trả lại khách" ? "customer" : category === "Trả nợ NCC" || category === "NCC hoàn tiền" ? "supplier" : "";
  return (
    <FormDialog
      trigger={trigger ?? (isIn ? "+ Phiếu thu" : "+ Phiếu chi")}
      triggerClass={triggerClass ?? (isIn ? "btn btn-primary" : "btn")}
      title={isIn ? "Lập phiếu thu" : "Lập phiếu chi"}
      action={submitCash}
    >
      <input type="hidden" name="type" value={type} />
      <div className="grid grid-cols-2 gap-3">
        <Field label="Ngày"><input type="date" name="date" defaultValue={today} className="input" required /></Field>
        <Field label="Số tiền"><input type="number" name="amount" min={1} defaultValue={defaultAmount || ""} className="input text-right" required /></Field>
        <Field label={isIn ? "Loại thu" : "Loại chi"}>
          {fixedCustomer || fixedSupplier ? (
            <input name="category" className="input" value={category} readOnly />
          ) : (
            <select name="category" className="input" value={category} onChange={(e) => setCategory(e.target.value)}>
              {categories.map((c) => <option key={c}>{c}</option>)}
            </select>
          )}
        </Field>
        <Field label="Hình thức">
          <select name="method" className="input"><option value="CASH">Tiền mặt</option><option value="BANK">Chuyển khoản</option></select>
        </Field>
        {partyKind === "customer" && (
          <Field label="Khách hàng" className="col-span-2">
            {fixedCustomer ? (
              <><input type="hidden" name="customerId" value={fixedCustomer.id} /><div className="input bg-slate-50">{fixedCustomer.name}</div></>
            ) : (
              <select name="customerId" className="input" required>
                <option value="">— Chọn khách hàng —</option>
                {customers.map((c) => <option key={c.id} value={c.id}>{c.name} ({c.code})</option>)}
              </select>
            )}
          </Field>
        )}
        {partyKind === "supplier" && (
          <Field label="Nhà cung cấp" className="col-span-2">
            {fixedSupplier ? (
              <><input type="hidden" name="supplierId" value={fixedSupplier.id} /><div className="input bg-slate-50">{fixedSupplier.name}</div></>
            ) : (
              <select name="supplierId" className="input" required>
                <option value="">— Chọn nhà cung cấp —</option>
                {suppliers.map((c) => <option key={c.id} value={c.id}>{c.name} ({c.code})</option>)}
              </select>
            )}
          </Field>
        )}
        <Field label="Ghi chú" className="col-span-2"><input name="note" className="input" /></Field>
      </div>
    </FormDialog>
  );
}
