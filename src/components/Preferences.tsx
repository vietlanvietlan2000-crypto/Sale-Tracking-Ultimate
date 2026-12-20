"use client";
import { Check, Crown, Moon, Sparkles, Sun } from "lucide-react";
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { FX_COOKIE, LANG_COOKIE, THEME_COOKIE, isTheme, type Locale, type Theme } from "@/lib/i18n";
import { useI18n } from "./I18nProvider";

const remember = (name: string, value: string) => {
  document.cookie = `${name}=${value}; path=/; max-age=31536000; samesite=lax`;
};

/** Nút đổi ngôn ngữ, hiệu ứng nền và giao diện */
export default function Preferences() {
  const { locale, t } = useI18n();
  const router = useRouter();
  const setLang = (lang: Locale) => {
    remember(LANG_COOKIE, lang);
    router.refresh();
  };
  const [menu, setMenu] = useState(false);
  const [theme, setTheme] = useState<Theme>();
  const opener = useRef<HTMLButtonElement>(null);
  const openMenu = () => {
    const now = document.documentElement.dataset.theme;
    setTheme(isTheme(now) ? now : "light");
    setMenu(!menu);
    opener.current?.focus(); // Safari không tự focus nút khi bấm, thiếu thì phím Esc không đóng được
  };
  const closeMenu = () => {
    setMenu(false);
    opener.current?.focus();
  };
  const pickTheme = (next: Theme) => {
    document.documentElement.dataset.theme = next;
    remember(THEME_COOKIE, next);
    closeMenu();
  };
  const themes = [
    { id: "light", name: t("Sáng"), icon: Sun, swatch: "bg-[linear-gradient(135deg,#fff_50%,#2563eb_50%)]" },
    { id: "dark", name: t("Tối"), icon: Moon, swatch: "bg-[linear-gradient(135deg,#0b1222_50%,#22d3ee_50%)]" },
    { id: "lyn", name: "LYN", icon: Crown, swatch: "bg-[linear-gradient(135deg,#f41a5d_50%,#ffd21f_50%)]" },
  ] as const;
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
      <div className="relative" onKeyDown={(e) => e.key === "Escape" && menu && closeMenu()}>
        <button ref={opener} type="button" onClick={openMenu} aria-expanded={menu} className={tool} aria-label={t("Chọn giao diện")} title={t("Chọn giao diện")}>
          <Sun className="dark:hidden lyn:hidden" />
          <Moon className="hidden dark:block" />
          <Crown className="hidden lyn:block" />
        </button>
        {menu && (
          <>
            <div className="fixed inset-0 z-40" onClick={() => setMenu(false)} />
            <div role="group" aria-label={t("Chọn giao diện")} className="theme-menu absolute right-0 top-full z-50 mt-2 w-44 rounded-xl border border-line bg-surface p-1.5 text-text shadow-xl">
              {themes.map((o) => (
                <button key={o.id} type="button" onClick={() => pickTheme(o.id)} aria-pressed={theme === o.id} className="flex min-h-11 w-full cursor-pointer items-center gap-2.5 rounded-lg px-2.5 text-sm font-semibold hover:bg-raised sm:min-h-10">
                  <span className={`size-5 shrink-0 rounded-full border border-line ${o.swatch}`} />
                  <o.icon className="size-4 shrink-0 text-muted" />
                  <span className="flex-1 text-left">{o.name}</span>
                  {theme === o.id && <Check className="size-4 shrink-0 text-accent-text" />}
                </button>
              ))}
            </div>
          </>
        )}
      </div>
    </div>
  );
}
