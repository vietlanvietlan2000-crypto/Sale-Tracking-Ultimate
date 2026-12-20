"use client";
import { usePathname, useSearchParams } from "next/navigation";
import { quickRanges } from "@/lib/quickRanges";
import { useI18n } from "./I18nProvider";

/** Nút chọn nhanh khoảng ngày. Giữ nguyên từ khóa và các bộ lọc khác đang dùng. */
export default function QuickRanges({ from, to, today }: { from: string; to: string; today: string }) {
  const { t } = useI18n();
  const path = usePathname();
  const params = useSearchParams();
  return (
    <div className="flex w-full flex-wrap gap-2" role="group" aria-label={t("Chọn nhanh khoảng ngày")}>
      {quickRanges(today).map((r) => {
        const next = new URLSearchParams(params);
        next.set("from", r.from);
        next.set("to", r.to);
        next.delete("page");
        const on = r.from === from && r.to === to;
        // Dùng <a> thay cho <Link>: đổi bộ lọc trên cùng một trang bằng <Link> hay bị kẹt, dữ liệu về rồi mà trang không đổi
        return <a key={r.label} href={`${path}?${next}`} aria-current={on || undefined} className={`btn btn-sm ${on ? "btn-primary" : ""}`}>{t(r.label)}</a>;
      })}
    </div>
  );
}
