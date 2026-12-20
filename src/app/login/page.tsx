"use client";
import { ArrowRight } from "lucide-react";
import { useActionState } from "react";
import { useI18n } from "@/components/I18nProvider";
import Preferences from "@/components/Preferences";
import { login } from "./actions";

export default function LoginPage() {
  const { t, tr } = useI18n();
  const [state, action, pending] = useActionState(login, undefined);
  return (
    <main className="flex min-h-dvh flex-col p-4 pt-[max(1rem,env(safe-area-inset-top))] sm:p-6">
      <div className="flex justify-end"><Preferences /></div>
      <div className="flex flex-1 items-center justify-center py-8">
        <form action={action} className="card w-full max-w-md space-y-5 p-6 sm:p-8">
          <div className="text-center">
            <img src="/icon-192.png" alt="" className="mx-auto size-16 rounded-2xl shadow-[0_6px_24px_rgba(var(--fx),.45)] lyn:hidden" />
            <img src="/icon-lyn.png" alt="LYN authentic" className="logo-lyn mx-auto mb-6 hidden w-72 max-w-full lyn:block" />
            <div className="brand-name mt-4 text-2xl"><span className="neon pr-1">Sale Tracking Ultimate</span></div>
            <p className="mt-1.5 text-sm text-muted">{t("Bán hàng, kho, quỹ và công nợ ở cùng một nơi.")}</p>
          </div>
          <h1 className="sr-only">{t("Đăng nhập")}</h1>
          <div>
            <label className="label" htmlFor="username">{t("Tên đăng nhập")}</label>
            <input id="username" name="username" className="input min-h-12 sm:min-h-12" autoComplete="username" autoCapitalize="none" defaultValue={state?.username} required />
          </div>
          <div>
            <label className="label" htmlFor="password">{t("Mật khẩu")}</label>
            <input id="password" name="password" type="password" className="input min-h-12 sm:min-h-12" autoComplete="current-password" required />
          </div>
          {state?.error && <p role="alert" className="rounded-xl bg-bad-soft px-3.5 py-2.5 text-sm text-bad">{tr(state.error)}</p>}
          <button className="btn btn-primary min-h-12 w-full text-base sm:min-h-12" disabled={pending}>{pending ? t("Đang đăng nhập…") : <>{t("Đăng nhập")}<ArrowRight /></>}</button>
        </form>
      </div>
    </main>
  );
}
