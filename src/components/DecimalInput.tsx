"use client";
import { useState } from "react";
import { cleanPasted } from "@/lib/moneyText";
import { useI18n } from "./I18nProvider";

type Props = {
  name: string;
  value?: number | null;
  onChange?: (v: number | null) => void;
  /** money: số tiền USD, hiểu cả 1,299.99 lẫn 1299,99. Còn lại (kg, %): dấu chấm hay phẩy đều là dấu thập phân */
  money?: boolean;
  max: number;
  required?: boolean;
  placeholder?: string;
  id?: string;
};

const parse = (text: string, money?: boolean) => {
  const raw = money ? cleanPasted(text) : text.replace(",", ".");
  const v = /\d/.test(raw) ? Number(raw) : NaN;
  return Number.isFinite(v) ? v : null;
};

/** Ô nhập số lẻ, gõ dấu chấm hay dấu phẩy đều được (khác MoneyInput, nơi dấu chấm là dấu hàng nghìn) */
export default function DecimalInput({ name, value, onChange, money, max, required, placeholder = "0", id }: Props) {
  const { t, locale } = useI18n();
  const show = (v: number | null | undefined) => (v === null || v === undefined ? "" : money || locale === "en" ? String(v) : String(v).replace(".", ","));
  const [text, setText] = useState(() => show(value));
  const number = parse(text, money);
  const bad = text.trim() !== "" && (number === null || number > max);
  return (
    <>
      <input
        id={id}
        type="text"
        inputMode="decimal"
        autoComplete="off"
        data-decimal={name}
        className="input text-right tabular-nums"
        value={text}
        placeholder={placeholder}
        required={required}
        ref={(el) => el?.setCustomValidity(bad ? t("Nhập số từ 0 đến {n}.", { n: max }) : "")}
        onFocus={(e) => e.currentTarget.select()}
        onChange={(e) => {
          const next = e.target.value.replace(/[^\d.,]/g, "");
          setText(next);
          onChange?.(parse(next, money));
        }}
      />
      <input type="hidden" name={name} value={number ?? ""} />
    </>
  );
}
