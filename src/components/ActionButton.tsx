"use client";
import { useTransition } from "react";
import { useI18n } from "./I18nProvider";

/** Nút gọi server action có hỏi xác nhận */
export default function ActionButton({ action, confirm: msg, children, className = "btn btn-danger btn-sm" }: { action: () => Promise<void>; confirm?: string; children: React.ReactNode; className?: string }) {
  const { t } = useI18n();
  const [pending, start] = useTransition();
  return (
    <button
      className={className}
      disabled={pending}
      onClick={() => {
        if (msg && !window.confirm(msg)) return;
        start(async () => {
          try {
            await action();
          } catch {
            alert(t("Có lỗi xảy ra."));
          }
        });
      }}
    >
      {pending ? t("Đang xử lý…") : children}
    </button>
  );
}
