"use client";
import { useEffect, useRef, useState } from "react";
import { useFormAction } from "./useFormAction";
import type { ActionState } from "@/app/(app)/actions";

/** Nút mở hộp thoại chứa form gửi tới server action; tự đóng khi lưu thành công */
export default function FormDialog({
  trigger,
  title,
  action,
  children,
  submitLabel = "Lưu",
  triggerClass = "btn btn-primary",
}: {
  trigger: React.ReactNode;
  title: string;
  action: (s: ActionState, f: FormData) => Promise<ActionState>;
  children: React.ReactNode;
  submitLabel?: string;
  triggerClass?: string;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const [key, setKey] = useState(0);
  const { state, onSubmit, pending } = useFormAction(action);
  useEffect(() => {
    if (state?.ok) ref.current?.close();
  }, [state]);
  return (
    <>
      <button type="button" className={triggerClass} onClick={() => { setKey((k) => k + 1); ref.current?.showModal(); }}>
        {trigger}
      </button>
      <dialog ref={ref} className="m-auto w-[min(560px,calc(100vw-2rem))] rounded-xl p-0 shadow-xl backdrop:bg-black/40">
        <form key={key} method="post" onSubmit={onSubmit} className="space-y-3 p-5">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-semibold">{title}</h2>
            <button type="button" className="text-xl text-slate-400 hover:text-slate-600" onClick={() => ref.current?.close()} aria-label="Đóng">×</button>
          </div>
          {children}
          {state?.error && <p className="text-sm text-red-600">{state.error}</p>}
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" className="btn" onClick={() => ref.current?.close()}>Hủy</button>
            <button className="btn btn-primary" disabled={pending}>{pending ? "Đang lưu…" : submitLabel}</button>
          </div>
        </form>
      </dialog>
    </>
  );
}

export function Field({ label, children, className = "" }: { label: string; children: React.ReactNode; className?: string }) {
  return (
    <div className={className}>
      <label className="label">{label}</label>
      {children}
    </div>
  );
}
