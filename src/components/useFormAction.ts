"use client";
import { useActionState, startTransition } from "react";
import type { ActionState } from "@/app/(app)/actions";

/**
 * Như useActionState nhưng gửi form qua onSubmit, để React KHÔNG tự xóa các ô
 * đã nhập khi server báo lỗi.
 */
export function useFormAction(action: (s: ActionState, f: FormData) => Promise<ActionState>) {
  const [state, run, pending] = useActionState(action, undefined);
  const onSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    startTransition(() => run(fd));
  };
  return { state, onSubmit, pending };
}
