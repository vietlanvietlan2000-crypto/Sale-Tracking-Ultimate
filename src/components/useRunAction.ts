"use client";
import { useCallback, useReducer } from "react";

type Result<T> = { ok: true; value: T } | { ok: false };

/**
 * Gọi server action, không để lỗi mạng hay lỗi quyền làm hỏng màn hình. Hết phiên đăng nhập thì mở trang đăng nhập.
 *
 * Sau khi lưu, bước làm mới trang của Next đôi khi bị treo: dữ liệu mới đã về nhưng React không vẽ lại cho tới lần cập nhật
 * kế tiếp. Vì vậy sau mỗi lần gọi, vẽ lại nút này vài lần (rất nhẹ, không gọi máy chủ) để phần đang treo được làm tiếp.
 */
export function useRunAction() {
  const [, nudge] = useReducer((n: number) => n + 1, 0);
  return useCallback(async <T,>(call: () => Promise<T>): Promise<Result<T>> => {
    try {
      return { ok: true, value: await call() };
    } catch (e) {
      if (String((e as { digest?: unknown })?.digest).startsWith("NEXT_REDIRECT")) location.assign("/login");
      return { ok: false };
    } finally {
      for (const ms of [50, 250, 1000, 3000]) setTimeout(nudge, ms);
    }
  }, []);
}
