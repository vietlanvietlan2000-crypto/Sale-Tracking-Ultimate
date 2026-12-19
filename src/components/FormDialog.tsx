"use client";
import { X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useI18n } from "./I18nProvider";
import { useFormAction } from "./useFormAction";
import type { ActionState, Created } from "@/app/(app)/actions";

/** Nút mở hộp thoại chứa form gửi tới server action; tự đóng khi lưu thành công */
export default function FormDialog({
  trigger,
  title,
  action,
  children,
  submitLabel,
  triggerClass = "btn btn-primary",
  triggerRef,
  onCreated,
}: {
  trigger: React.ReactNode;
  title: string;
  action: (s: ActionState, f: FormData) => Promise<ActionState>;
  children: React.ReactNode;
  submitLabel?: string;
  triggerClass?: string;
  triggerRef?: React.Ref<HTMLButtonElement>;
  /** Gọi sau khi tạo xong và hộp thoại đã đóng */
  onCreated?: (created: Created) => void;
}) {
  const { t, tr } = useI18n();
  const ref = useRef<HTMLDialogElement>(null);
  const [key, setKey] = useState(0);
  const { state, onSubmit, pending } = useFormAction(action);
  const created = useRef(onCreated);
  useEffect(() => {
    created.current = onCreated;
  });
  useEffect(() => {
    if (!state?.ok) return;
    ref.current?.close();
    if (state.created) created.current?.(state.created);
  }, [state]);
  return (
    <>
      <button ref={triggerRef} type="button" className={triggerClass} onClick={() => { setKey((k) => k + 1); ref.current?.showModal(); }}>
        {trigger}
      </button>
      <dialog ref={ref} className="sheet">
        <form key={key} method="post" onSubmit={onSubmit} className="space-y-4 whitespace-normal p-5 text-left">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-semibold">{title}</h2>
            <button type="button" className="icon-btn -mr-2 text-muted hover:bg-raised" onClick={() => ref.current?.close()} aria-label={t("Đóng")}><X /></button>
          </div>
          {children}
          {state?.error && <p role="alert" className="rounded-xl bg-bad-soft px-3 py-2 text-sm text-bad">{tr(state.error)}</p>}
          <div className="grid grid-cols-2 gap-2 pt-1 sm:flex sm:justify-end">
            <button type="button" className="btn" onClick={() => ref.current?.close()}>{t("Hủy bỏ")}</button>
            <button className="btn btn-primary" disabled={pending}>{pending ? t("Đang lưu…") : submitLabel ?? t("Lưu")}</button>
          </div>
        </form>
      </dialog>
    </>
  );
}

export function Field({ label, children, className = "" }: { label: string; children: React.ReactNode; className?: string }) {
  return (
    <label className={`block ${className}`}>
      <span className="label">{label}</span>
      {children}
    </label>
  );
}
