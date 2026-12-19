"use client";
import { Moon, Sun } from "lucide-react";
import { useRouter } from "next/navigation";
import { LANG_COOKIE, THEME_COOKIE, type Locale } from "@/lib/i18n";
import { useI18n } from "./I18nProvider";

const remember = (name: string, value: string) => {
  document.cookie = `${name}=${value}; path=/; max-age=31536000; samesite=lax`;
};

/** Nút đổi ngôn ngữ và sáng/tối, dùng trên nền navy */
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
  return (
    <div className="flex items-center gap-1">
      <div className="flex rounded-xl bg-white/10 p-1" role="group" aria-label={t("Ngôn ngữ")}>
        {(["vi", "en"] as const).map((lang) => (
          <button
            key={lang}
            type="button"
            onClick={() => setLang(lang)}
            aria-pressed={locale === lang}
            aria-label={lang === "vi" ? "Tiếng Việt" : "English"}
            className={`h-8 min-w-9 cursor-pointer rounded-lg px-2 text-xs font-semibold uppercase transition-colors ${locale === lang ? "bg-white text-navy" : "text-white/70 hover:text-white"}`}
          >
            {lang}
          </button>
        ))}
      </div>
      <button type="button" onClick={toggleTheme} className="icon-btn text-white/80 hover:bg-white/10 hover:text-white" aria-label={t("Đổi giao diện sáng / tối")} title={t("Đổi giao diện sáng / tối")}>
        <Moon className="dark:hidden" />
        <Sun className="hidden dark:block" />
      </button>
    </div>
  );
}
