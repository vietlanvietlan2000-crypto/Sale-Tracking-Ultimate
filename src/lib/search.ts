/*
 * Tìm kiếm dùng chung cho mọi ô tìm: không phân biệt dấu, hoa thường, kiểu chữ (𝐖𝐡𝐨𝐨 = whoo) và thứ tự từ.
 * Kết quả xếp theo độ khớp. Không có gì khớp thì thử gần đúng (gõ sai 1-2 chữ, gõ liền, hoặc gõ chữ cái đầu của tên).
 */

/** Đưa về chữ thường không dấu, chỉ còn chữ và số cách nhau bằng một dấu cách */
export function fold(text: string) {
  return text
    .normalize("NFKD") // tách dấu, đồng thời đổi chữ kiểu đậm / nghiêng / toàn khổ về chữ thường
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replace(/đ/g, "d")
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim()
    .replace(/(\d) (ml|g|kg|mg|oz)\b/g, "$1$2"); // "100 ml" = "100ml"
}

/** Nồng độ nước hoa viết đầy đủ hay viết tắt đều như nhau */
const shorten = (folded: string) => folded.replace(/\beau de parfum\b/g, "edp").replace(/\beau de toilette\b/g, "edt");

type Doc<T> = { item: T; name: string; words: string[]; joined: string; initials: string; codes: string[] };

/** `name`: phần chữ để tìm; `codes`: mã, mã vạch, số điện thoại */
export function indexOf<T>(items: T[], read: (item: T) => { name: string; codes?: (string | null | undefined)[] }): Doc<T>[] {
  return items.map((item) => {
    const { name, codes = [] } = read(item);
    const full = fold(name);
    const short = shorten(full);
    const words = full.split(" ");
    return {
      item,
      name: full,
      words: short === full ? words : [...new Set([...words, ...short.split(" ")])],
      joined: full.replaceAll(" ", ""),
      initials: words.map((w) => w[0] ?? "").join(""),
      codes: codes.map((c) => fold(c ?? "").replaceAll(" ", "")).filter(Boolean),
    };
  });
}

function tokensOf(query: string) {
  const q = shorten(fold(query));
  // Số điện thoại, mã vạch gõ có dấu cách
  if (/^[\d ]{8,}$/.test(q)) return [q.replaceAll(" ", "")];
  return [...new Set(q.split(" ").filter(Boolean))];
}

/** Điểm của một từ cần tìm; 0 là không khớp */
function strict(d: Doc<unknown>, token: string) {
  let best = 0;
  for (const w of d.words) best = Math.max(best, w === token ? 10 : w.startsWith(token) ? 7 : token.length > 1 && w.includes(token) ? 4 : 0);
  for (const c of d.codes) best = Math.max(best, c === token ? 12 : c.startsWith(token) ? 6 : token.length > 1 && c.includes(token) ? 3 : 0);
  return best;
}

/** Số chữ sai khác giữa hai từ (thêm, bớt, thay, hoặc đảo hai chữ cạnh nhau) */
function distance(a: string, b: string) {
  let before: number[] = [];
  let prev = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const row = [i];
    for (let j = 1; j <= b.length; j++) {
      const same = a[i - 1] === b[j - 1];
      row[j] = Math.min(prev[j] + 1, row[j - 1] + 1, prev[j - 1] + (same ? 0 : 1));
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) row[j] = Math.min(row[j], before[j - 2] + 1);
    }
    before = prev;
    prev = row;
  }
  return prev[b.length];
}

function loose(d: Doc<unknown>, token: string) {
  const exact = strict(d, token);
  // Có chữ số là mã hoặc dung tích: không đoán, tránh ra nhầm hàng
  if (exact || /\d/.test(token)) return exact;
  if (token.length >= 5 && d.joined.includes(token)) return 3; // gõ liền các từ: "clubdenuit"
  if (token.length >= 3 && d.initials.includes(token)) return 3;
  if (token.length < 4) return 0;
  const allowed = token.length >= 8 ? 2 : 1;
  let best = 0;
  for (const w of d.words) {
    if (w.length < 3) continue;
    const gap = Math.min(distance(token, w), distance(token, w.slice(0, token.length)));
    if (gap <= allowed) best = Math.max(best, 3 - gap);
  }
  return best;
}

/** `fuzzy`: không có kết quả khớp hẳn, đây chỉ là gợi ý gần đúng */
export function search<T>(docs: Doc<T>[], query: string, { guess = true } = {}): { items: T[]; fuzzy: boolean } {
  const tokens = tokensOf(query);
  if (!tokens.length) return { items: query.trim() ? [] : docs.map((d) => d.item), fuzzy: false };
  const phrase = fold(query);
  // Mã gõ nguyên cả dấu gạch: "BH-20261220-001"
  const code = phrase.replaceAll(" ", "");
  const run = (score: typeof strict) => {
    const hits: { item: T; points: number }[] = [];
    for (const d of docs) {
      const points = tokens.map((token) => score(d, token));
      const byCode = code.length < 2 ? 0 : d.codes.includes(code) ? 30 : d.codes.some((c) => c.includes(code)) ? 6 : 0;
      if (points.includes(0) && !byCode) continue;
      const bonus = d.name.startsWith(phrase) ? 8 : ` ${d.name}`.includes(` ${phrase}`) ? 5 : 0;
      hits.push({ item: d.item, points: points.reduce((a, b) => a + b, bonus + byCode) });
    }
    return hits.sort((a, b) => b.points - a.points).map((h) => h.item);
  };
  const items = run(strict);
  if (items.length || !guess) return { items, fuzzy: false };
  const close = run(loose);
  return { items: close, fuzzy: close.length > 0 };
}
