"use client";
import { Printer } from "lucide-react";
import { useI18n } from "./I18nProvider";

export default function PrintButton() {
  const { t } = useI18n();
  return <button type="button" className="btn" onClick={() => window.print()}><Printer />{t("In")}</button>;
}
