"use client";
import { useState } from "react";
import { useI18n } from "./I18nProvider";
import { useRunAction } from "./useRunAction";

/** Nút gọi server action có hỏi xác nhận */
export default function ActionButton({ action, confirm: msg, children, className = "btn btn-danger btn-sm" }: { action: () => Promise<void>; confirm?: string; children: React.ReactNode; className?: string }) {
  const { t } = useI18n();
  const [pending, setPending] = useState(false);
  const runAction = useRunAction();
  return (
    <button
      className={className}
      disabled={pending}
      onClick={async () => {
        if (msg && !window.confirm(msg)) return;
        // Không dùng useTransition: xem useFormAction
        setPending(true);
        const { ok } = await runAction(action);
        setPending(false);
        if (!ok) alert(t("Có lỗi xảy ra."));
      }}
    >
      {pending ? t("Đang xử lý…") : children}
    </button>
  );
}
