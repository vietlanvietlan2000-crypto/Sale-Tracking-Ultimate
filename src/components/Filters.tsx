"use client";
import { Search, SlidersHorizontal } from "lucide-react";
import { useState } from "react";
import { useI18n } from "./I18nProvider";

/** Thanh lọc dạng GET form. Trên điện thoại chỉ hiện ô tìm kiếm, các ô còn lại mở bằng nút lọc. */
export default function Filters({ q, placeholder, children, footer }: { q?: string; placeholder?: string; children?: React.ReactNode; /** Luôn hiện, kể cả trên điện thoại */ footer?: React.ReactNode }) {
  const { t } = useI18n();
  const [open, setOpen] = useState(q === undefined);
  return (
    <form className="no-print card mb-4 flex flex-wrap items-end gap-2 p-3 sm:gap-3 sm:p-4">
      {q !== undefined && (
        <div className="relative min-w-0 flex-1 basis-0 sm:min-w-56">
          <Search className="pointer-events-none absolute bottom-3.5 left-3 size-4 text-muted sm:bottom-3" />
          <input name="q" type="search" defaultValue={q} placeholder={placeholder} aria-label={t("Tìm kiếm")} className="input pl-9" />
        </div>
      )}
      {q !== undefined && children && (
        <button type="button" className="btn px-3 sm:hidden" onClick={() => setOpen(!open)} aria-expanded={open} aria-label={t("Bộ lọc")}><SlidersHorizontal /></button>
      )}
      <div className={`${open ? "grid" : "hidden"} w-full grid-cols-2 items-end gap-2 sm:flex sm:w-auto sm:gap-3`}>
        {children}
        <button className="btn col-span-2">{t("Lọc")}</button>
      </div>
      {footer}
    </form>
  );
}
