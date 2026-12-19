"use client";
import { useTransition } from "react";

/** Nút gọi server action có hỏi xác nhận */
export default function ActionButton({ action, confirm: msg, children, className = "btn btn-danger btn-sm" }: { action: () => Promise<void>; confirm?: string; children: React.ReactNode; className?: string }) {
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
          } catch (e) {
            alert(e instanceof Error ? e.message : "Có lỗi xảy ra.");
          }
        });
      }}
    >
      {pending ? "Đang xử lý…" : children}
    </button>
  );
}
