"use client";
import { ArrowRight } from "lucide-react";
import { useActionState } from "react";
import { useI18n } from "@/components/I18nProvider";
import Preferences from "@/components/Preferences";
import { login } from "./actions";

// Dãy cột trang trí, gợi biểu đồ doanh thu
const bars = [28, 44, 36, 58, 50, 72, 62, 84, 70, 100];

export default function LoginPage() {
  const { t, tr } = useI18n();
  const [state, action, pending] = useActionState(login, undefined);
  return (
    <main className="grid min-h-dvh grid-rows-[auto_1fr] bg-side text-white lg:grid-cols-[1.1fr_1fr] lg:grid-rows-1">
      <section className="flex flex-col justify-between gap-8 px-6 pb-8 pt-[max(1rem,env(safe-area-inset-top))] lg:p-12">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <img src="/icon-192.png" alt="" className="size-11 rounded-xl" />
            <span className="font-display font-semibold max-sm:hidden">Sale Tracking Ultimate</span>
          </div>
          <Preferences />
        </div>
        <div className="hidden h-64 items-end gap-3 lg:flex" aria-hidden>
          {bars.map((h, i) => (
            <div key={i} className={`bar-in flex-1 rounded-t-lg ${i === bars.length - 1 ? "bg-accent" : "bg-white/10"}`} style={{ height: `${h}%`, animationDelay: `${i * 50}ms` }} />
          ))}
        </div>
        <p className="max-w-md font-display text-2xl font-bold leading-snug tracking-tight sm:text-3xl lg:text-4xl lg:leading-tight">{t("Bán hàng, kho, quỹ và công nợ ở cùng một nơi.")}</p>
      </section>
      <section className="flex items-start justify-center rounded-t-3xl bg-bg px-6 py-10 text-text lg:items-center lg:rounded-none">
        <form action={action} className="w-full max-w-sm space-y-5">
          <h1 className="page-title">{t("Đăng nhập")}</h1>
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
      </section>
    </main>
  );
}
