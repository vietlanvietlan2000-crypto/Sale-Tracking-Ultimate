import "server-only";

const SOURCE = "https://portal.vietcombank.com.vn/Usercontrols/TVPortal.TyGia/pXML.aspx";
const HOUR = 3600_000;

type Cache = { rate: number; at: number; nextTry: number };
const store = globalThis as unknown as { usdRate?: Cache };

/** Giá bán ra USD của Vietcombank, đọc lại mỗi giờ. Không đọc được thì giữ số gần nhất; chưa từng đọc được thì trả về null. */
export async function vietcombankUsd(): Promise<{ rate: number; at: Date } | null> {
  const now = Date.now();
  const c = (store.usdRate ??= { rate: 0, at: 0, nextTry: 0 });
  if (now >= c.nextTry) {
    c.nextTry = now + 5 * 60_000;
    try {
      const res = await fetch(SOURCE, { cache: "no-store", signal: AbortSignal.timeout(4000) });
      const row = /<Exrate[^>]*CurrencyCode="USD"[^>]*>/.exec(await res.text())?.[0] ?? "";
      const rate = Number(/Sell="([\d.,]+)"/.exec(row)?.[1].replaceAll(",", ""));
      if (rate >= 10000 && rate <= 100000) Object.assign(c, { rate, at: now, nextTry: now + HOUR });
    } catch {
      // Mất mạng hoặc ngân hàng bảo trì: thử lại sau 5 phút
    }
  }
  return c.rate ? { rate: c.rate, at: new Date(c.at) } : null;
}
