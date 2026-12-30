"use client";
import { useRef, useState } from "react";
import type { ActionState } from "@/app/(app)/actions";
import { useRunAction } from "./useRunAction";

/**
 * Gửi form tới server action qua onSubmit, để React KHÔNG tự xóa các ô đã nhập khi server báo lỗi.
 * Không dùng useActionState / useTransition: hai hàm đó chờ cả trang làm mới xong mới coi là lưu xong,
 * mà bước làm mới đôi khi bị treo, làm nút kẹt ở "Đang lưu…" dù dữ liệu đã lưu.
 */
export function useFormAction(action: (s: ActionState, f: FormData) => Promise<ActionState>) {
  const [state, setState] = useState<ActionState>(undefined);
  const [pending, setPending] = useState(false);
  const runAction = useRunAction();
  const busy = useRef(false);
  const onSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (busy.current) return;
    const fd = new FormData(e.currentTarget);
    busy.current = true;
    setPending(true);
    const result = await runAction(() => action(state, fd));
    busy.current = false;
    setPending(false);
    setState(result.ok ? result.value : { error: "Có lỗi xảy ra." });
  };
  return { state, onSubmit, pending };
}
