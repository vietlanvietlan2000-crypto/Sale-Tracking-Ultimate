"use client";
import { useActionState } from "react";
import { login } from "./actions";

export default function LoginPage() {
  const [state, action, pending] = useActionState(login, undefined);
  return (
    <main className="flex min-h-screen items-center justify-center p-4">
      <form action={action} className="card card-pad w-full max-w-sm space-y-4">
        <div className="text-center">
          <img src="/icon-192.png" alt="" className="mx-auto mb-2 h-14 w-14 rounded-xl" />
          <h1 className="text-lg font-semibold">Sale Tracking Ultimate</h1>
          <p className="text-sm text-slate-500">Đăng nhập để tiếp tục</p>
        </div>
        <div>
          <label className="label" htmlFor="username">Tên đăng nhập</label>
          <input id="username" name="username" className="input" autoComplete="username" defaultValue={state?.username} autoFocus required />
        </div>
        <div>
          <label className="label" htmlFor="password">Mật khẩu</label>
          <input id="password" name="password" type="password" className="input" autoComplete="current-password" required />
        </div>
        {state?.error && <p className="text-sm text-red-600">{state.error}</p>}
        <button className="btn btn-primary w-full" disabled={pending}>{pending ? "Đang đăng nhập…" : "Đăng nhập"}</button>
      </form>
    </main>
  );
}
