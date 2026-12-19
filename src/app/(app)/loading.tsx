import { getI18n } from "@/lib/i18n-server";

/** Khung chờ hiện ngay khi chuyển trang, trong lúc đọc dữ liệu từ database */
export default async function Loading() {
  const { t } = await getI18n();
  return (
    <div className="animate-pulse space-y-4" role="status" aria-label={t("Đang tải…")}>
      <div className="h-9 w-52 rounded-xl bg-raised" />
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {[0, 1, 2, 3].map((i) => <div key={i} className="h-24 rounded-2xl bg-raised" />)}
      </div>
      <div className="h-80 rounded-2xl bg-raised" />
    </div>
  );
}
