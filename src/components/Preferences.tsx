"use client";
import { Moon, Sparkles, Sun } from "lucide-react";
import { useRouter } from "next/navigation";
import { FX_COOKIE, LANG_COOKIE, THEME_COOKIE, type Locale } from "@/lib/i18n";
import { useI18n } from "./I18nProvider";

const remember = (name: string, value: string) => {
  document.cookie = `${name}=${value}; path=/; max-age=31536000; samesite=lax`;
};

/** Nút đổi ngôn ngữ, hiệu ứng nền và sáng/tối */
export default function Preferences() {
  const { locale, t } = useI18n();
  const router = useRouter();
  const setLang = (lang: Locale) => {
    remember(LANG_COOKIE, lang);
    router.refresh();
  };
  const toggleTheme = () => {
    const root = document.documentElement;
    const next = root.dataset.theme === "dark" ? "light" : "dark";
    root.dataset.theme = next;
    remember(THEME_COOKIE, next);
  };
  const toggleFx = () => {
    const root = document.documentElement;
    const off = root.dataset.fx !== "off";
    if (off) root.dataset.fx = "off";
    else delete root.dataset.fx;
    remember(FX_COOKIE, off ? "off" : "on");
  };
  const tool = "icon-btn size-9 border border-line bg-surface text-muted hover:border-accent hover:text-accent-text [&_svg]:size-[18px]";
  return (
    <div className="flex items-center gap-2">
      <div className="seg" role="group" aria-label={t("Ngôn ngữ")}>
        {(["vi", "en"] as const).map((lang) => (
          <button key={lang} type="button" onClick={() => setLang(lang)} aria-pressed={locale === lang} aria-label={lang === "vi" ? "Tiếng Việt" : "English"} className="seg-item h-[34px] px-2.5 text-xs uppercase">
            {lang}
          </button>
        ))}
      </div>
      <button type="button" onClick={toggleFx} className={`${tool} max-lg:hidden [[data-fx=off]_&]:opacity-50`} aria-label={t("Bật / tắt hiệu ứng nền")} title={t("Bật / tắt hiệu ứng nền")}>
        <Sparkles />
      </button>
      <button type="button" onClick={toggleTheme} className={tool} aria-label={t("Đổi giao diện sáng / tối")} title={t("Đổi giao diện sáng / tối")}>
        <Moon className="dark:hidden" />
        <Sun className="hidden dark:block" />
      </button>
    </div>
  );
}
