"use client";
import { SlidersHorizontal } from "lucide-react";
import { useEffect, useState } from "react";
import { saveOrderQuote, saveOrderTerms } from "@/app/(app)/actions";
import { orderPrice, termsKey, usd, type OrderTerms } from "@/lib/orderPrice";
import DecimalInput from "./DecimalInput";
import FormDialog, { Field } from "./FormDialog";
import { useI18n } from "./I18nProvider";
import MoneyInput from "./MoneyInput";
import { ImageField } from "./ProductImage";
import { useFormAction } from "./useFormAction";

/** rateNote: tỷ giá này lấy ở đâu */
export default function OrderPriceForm({ terms, rateNote, uploads, isAdmin }: { terms: OrderTerms; rateNote: string; uploads: boolean; isAdmin: boolean }) {
  const { t, tr, money, qty } = useI18n();
  const { state, onSubmit, pending } = useFormAction(saveOrderQuote);
  const [form, setForm] = useState(0);
  const [price, setPrice] = useState<number | null>(null);
  const [tax, setTax] = useState<number | null>(terms.taxPct);
  const [weight, setWeight] = useState<number | null>(null);
  useEffect(() => {
    if (!state?.ok) return;
    // Lưu xong thì trống ô để nhập món kế tiếp; giữ mức thuế vì thường mua cùng một nơi
    setForm((k) => k + 1);
    setPrice(null);
    setWeight(null);
  }, [state]);

  const r = orderPrice({ ...terms, priceUsd: price ?? 0, taxPct: tax ?? 0, weightKg: weight ?? 0 });
  const line = (label: string, value: string, strong = false) => (
    <div className={`flex items-baseline justify-between gap-4 py-2 ${strong ? "font-semibold" : ""}`}>
      <dt className={strong ? "" : "text-muted"}>{label}</dt>
      <dd className="whitespace-nowrap text-right tabular-nums">{value}</dd>
    </div>
  );
  const noShip = !terms.shipPerKg ? t("Chưa gồm tiền vận chuyển: quản trị chưa đặt phí mỗi kg.") : !weight ? t("Chưa gồm tiền vận chuyển: chưa nhập cân nặng.") : "";

  return (
    <form method="post" onSubmit={onSubmit} className="mb-4 grid items-start gap-4 lg:grid-cols-2">
      <input type="hidden" name="seen" value={termsKey(terms)} />
      <section className="card card-pad">
        <div key={form} className="grid grid-cols-2 gap-3">
          <Field label={t("Tên món hàng *")} className="col-span-2"><input name="name" className="input" required maxLength={200} /></Field>
          <Field label={t("Giá ở Mỹ (USD) *")}><DecimalInput name="priceUsd" money max={1000000} required placeholder="0.00" value={price} onChange={setPrice} /></Field>
          <Field label={t("Cân nặng (kg)")}><DecimalInput name="weightKg" max={1000} value={weight} onChange={setWeight} /></Field>
          <Field label={t("Thuế California (%)")} className="col-span-2 sm:col-span-1"><DecimalInput name="taxPct" max={20} value={tax} onChange={setTax} /></Field>
          <p className="col-span-2 text-xs text-muted">{t("Mức chung của bang là 7,25%. Nhiều thành phố thu cao hơn, hãy sửa theo hóa đơn của cửa hàng.")}</p>
          {(uploads || isAdmin) && <ImageField uploads={uploads} isAdmin={isAdmin} allowLink={false} label={t("Ảnh món hàng")} />}
        </div>
        <div className="mt-4 flex flex-wrap items-center gap-3">
          <button className="btn btn-primary" disabled={pending || !terms.rate}>{pending ? t("Đang lưu…") : t("Lưu bảng giá")}</button>
          {state?.error && <p role="alert" className="text-sm text-bad">{tr(state.error)}</p>}
          {state?.ok && price === null && <p role="status" className="text-sm text-good">{tr(state.ok)}</p>}
        </div>
      </section>
      <section className="card card-pad" aria-live="polite">
        {!terms.rate && <p role="alert" className="mb-3 rounded-xl bg-bad-soft px-3 py-2 text-sm text-bad">{t("Chưa lấy được tỷ giá. Nhờ quản trị nhập tỷ giá ở nút Mức tính giá.")}</p>}
        <dl className="divide-y divide-line text-sm">
          {line(t("Giá ở Mỹ"), usd(price ?? 0))}
          {line(t("Thuế {n}%", { n: qty(tax ?? 0) }), usd(r.tax))}
          {line(t("Tổng trả ở Mỹ"), usd(r.totalUsd), true)}
          <div className="py-2">
            <div className="flex items-baseline justify-between gap-4"><dt className="text-muted">{t("Tỷ giá 1 USD")}</dt><dd className="tabular-nums">{terms.rate ? money(terms.rate) : "–"}</dd></div>
            <p className="text-xs text-muted">{rateNote}</p>
          </div>
          {line(t("Giá vốn tham khảo"), money(r.cost), true)}
          {line(t("Vận chuyển về Việt Nam ({kg} kg × {fee})", { kg: qty(weight ?? 0), fee: money(terms.shipPerKg) }), money(r.ship))}
          {terms.markupPct > 0 && line(t("Tiền lời {n}%", { n: qty(terms.markupPct) }), money(r.markup))}
        </dl>
        <div className="mt-1 border-t border-line pt-3">
          <div className="text-sm text-muted">{t("Giá bán tham khảo")}</div>
          <output data-testid="sell" className="glow block text-3xl font-bold tabular-nums [overflow-wrap:anywhere]">{money(r.price)}</output>
          {noShip && <p className="mt-1 text-sm text-warn">{noShip}</p>}
        </div>
      </section>
    </form>
  );
}

/** Quản trị đặt các mức dùng chung. fixedRate = 0: tự lấy tỷ giá */
export function OrderTermsForm({ terms, fixedRate }: { terms: OrderTerms; fixedRate: number }) {
  const { t } = useI18n();
  return (
    <FormDialog trigger={<><SlidersHorizontal />{t("Mức tính giá")}</>} triggerClass="btn" title={t("Mức tính giá")} action={saveOrderTerms}>
      <Field label={t("Phí vận chuyển về Việt Nam (₫ mỗi kg)")}><MoneyInput name="shipPerKg" defaultValue={terms.shipPerKg} className="input" /></Field>
      <Field label={t("Tỷ giá 1 USD (₫)")}><MoneyInput name="rate" defaultValue={fixedRate} placeholder={t("Để trống: tự lấy của Vietcombank")} className="input" /></Field>
      <div className="grid grid-cols-2 gap-3">
        <Field label={t("Thuế để sẵn (%)")}><DecimalInput name="taxPct" max={20} value={terms.taxPct} /></Field>
        <Field label={t("Tiền lời cộng thêm (%)")}><DecimalInput name="markupPct" max={1000} value={terms.markupPct || null} /></Field>
      </div>
      <p className="text-xs text-muted">{t("Các mức mới chỉ áp dụng cho món tính sau. Bảng giá đã lưu giữ nguyên.")}</p>
    </FormDialog>
  );
}
