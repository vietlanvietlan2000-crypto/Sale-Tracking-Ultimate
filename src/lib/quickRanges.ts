/** Các khoảng ngày chọn nhanh. `today` dạng yyyy-mm-dd theo giờ Việt Nam; mọi khoảng đều gồm cả hai đầu. */
export function quickRanges(today: string) {
  const [y, m, d] = today.split("-").map(Number);
  // Tính trên lịch thuần bằng giờ UTC để không lệch ngày theo múi giờ của máy
  const day = (year: number, month: number, date: number) => new Date(Date.UTC(year, month - 1, date)).toISOString().slice(0, 10);
  const daysIn = (year: number, month: number) => new Date(Date.UTC(year, month, 0)).getUTCDate();
  return [
    { label: "7 ngày", from: day(y, m, d - 6), to: today },
    { label: "Tháng này", from: day(y, m, 1), to: today },
    { label: "Tháng trước", from: day(y, m - 1, 1), to: day(y, m, 0) },
    // Từ ngày kế tiếp của ngày này 3 tháng trước; 31/05 thì lấy theo ngày cuối tháng 2
    { label: "3 tháng", from: day(y, m - 3, Math.min(d, daysIn(y, m - 3)) + 1), to: today },
    { label: "Năm nay", from: day(y, 1, 1), to: today },
    { label: "Năm trước", from: day(y - 1, 1, 1), to: day(y - 1, 12, 31) },
  ] as const;
}
