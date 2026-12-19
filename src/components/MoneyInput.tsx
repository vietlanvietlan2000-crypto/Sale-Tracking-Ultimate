"use client";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { cleanPasted, cleanTyped, marksOf, sameNumber, showRaw, toNumber, toRaw } from "@/lib/moneyText";
import { useI18n } from "./I18nProvider";

type Props = {
  /** Có `name` thì gửi kèm form (dạng số thường, không có dấu phân cách) */
  name?: string;
  defaultValue?: number | null;
  /** Truyền `value` và `onChange` nếu màn hình tự giữ giá trị. Ô trống trả về null. */
  value?: number | null;
  onChange?: (v: number | null) => void;
  /** Số gợi ý hiện mờ khi ô trống */
  hint?: number;
  placeholder?: string;
  min?: number;
  max?: number;
  negative?: boolean;
  required?: boolean;
  disabled?: boolean;
  className?: string;
  "aria-label"?: string;
};

/** Ô nhập tiền: tự thêm dấu phân cách hàng nghìn khi gõ, số 0 để trống, bấm vào là chọn hết để gõ đè. */
export default function MoneyInput({ name, defaultValue, value, onChange, hint, placeholder, min = 0, max, negative, required, disabled, className = "", ...aria }: Props) {
  const { t, locale } = useI18n();
  const marks = marksOf(locale);
  const [raw, setRaw] = useState(() => toRaw(value === undefined ? defaultValue : value));
  // Giá trị đổi từ bên ngoài (ví dụ tổng tiền thay đổi) thì hiện theo
  if (value !== undefined && !sameNumber(raw, value)) setRaw(toRaw(value));
  const ref = useRef<HTMLInputElement>(null);
  /** Số ký tự (không kể dấu phân cách) đứng trước con trỏ, để đặt lại con trỏ sau khi thêm dấu */
  const caret = useRef<number | null>(null);
  const entering = useRef(false);
  const shown = showRaw(raw, marks);
  const number = toNumber(raw);

  const isMark = (ch: string) => ch === marks.group;
  const count = (text: string) => [...text].filter((ch) => /\d/.test(ch) || ch === marks.dec || ch === "-").length;

  useLayoutEffect(() => {
    const el = ref.current;
    if (!el || caret.current === null) return;
    let i = 0;
    for (let left = caret.current; i < shown.length && left > 0; i++) if (!isMark(shown[i])) left--;
    caret.current = null;
    if (document.activeElement === el) el.setSelectionRange(i, i);
  });

  const invalid = number === null ? "" : !negative && number < min ? t("Nhập số từ {n} trở lên.", { n: showRaw(String(min), marks) }) : max !== undefined && number > max ? t("Nhập số không quá {n}.", { n: showRaw(String(max), marks) }) : "";
  useEffect(() => ref.current?.setCustomValidity(invalid), [invalid]);

  function apply(next: string, before: number) {
    caret.current = before;
    setRaw(next);
    onChange?.(toNumber(next));
  }

  return (
    <>
      <input
        {...aria}
        ref={ref}
        type="text"
        inputMode="decimal"
        autoComplete="off"
        data-money={name ?? ""}
        className={`text-right tabular-nums ${className}`}
        value={shown}
        placeholder={placeholder ?? showRaw(toRaw(hint) || "0", marks)}
        required={required}
        disabled={disabled}
        onChange={(e) => {
          const el = e.target;
          apply(cleanTyped(el.value, marks.dec, negative), count(el.value.slice(0, el.selectionStart ?? el.value.length)));
        }}
        onPaste={(e) => {
          e.preventDefault();
          const el = e.currentTarget;
          const pasted = cleanPasted(e.clipboardData.getData("text"), negative);
          if (!/\d/.test(pasted)) return;
          const head = el.value.slice(0, el.selectionStart ?? 0) + showRaw(pasted, marks);
          apply(cleanTyped(head + el.value.slice(el.selectionEnd ?? 0), marks.dec, negative), count(head));
        }}
        onKeyDown={(e) => {
          // Xóa ngay tại dấu phân cách thì bước qua dấu đó, để xóa đúng chữ số bên cạnh
          const el = e.currentTarget;
          const at = el.selectionStart ?? 0;
          if (at !== el.selectionEnd) return;
          if (e.key === "Backspace" && isMark(el.value[at - 1])) el.setSelectionRange(at - 1, at - 1);
          if (e.key === "Delete" && isMark(el.value[at])) el.setSelectionRange(at + 1, at + 1);
        }}
        onMouseDown={(e) => { entering.current = document.activeElement !== e.currentTarget; }}
        onFocus={(e) => e.currentTarget.select()}
        onMouseUp={(e) => {
          // Trình duyệt bỏ chọn khi nhả chuột, nên chọn lại ở lần bấm đầu tiên
          const el = e.currentTarget;
          if (entering.current && el.selectionStart === el.selectionEnd) el.select();
          entering.current = false;
        }}
      />
      {name && <input type="hidden" name={name} value={number ?? ""} disabled={disabled} />}
    </>
  );
}
