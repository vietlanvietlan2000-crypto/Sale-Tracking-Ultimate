"use client";
import { createContext, useContext, useMemo } from "react";
import { makeI18n, type Locale } from "@/lib/i18n";

const Context = createContext<Locale>("vi");

export function I18nProvider({ locale, children }: { locale: Locale; children: React.ReactNode }) {
  return <Context.Provider value={locale}>{children}</Context.Provider>;
}

export function useI18n() {
  const locale = useContext(Context);
  return useMemo(() => makeI18n(locale), [locale]);
}
