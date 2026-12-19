import Link from "next/link";

export function PageHeader({ title, subtitle, children }: { title: string; subtitle?: string; children?: React.ReactNode }) {
  return (
    <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
      <div>
        <h1 className="page-title">{title}</h1>
        {subtitle && <p className="mt-0.5 text-sm text-slate-500">{subtitle}</p>}
      </div>
      {children && <div className="no-print flex flex-wrap gap-2">{children}</div>}
    </div>
  );
}

export function Stat({ label, value, hint, tone = "default" }: { label: string; value: string; hint?: string; tone?: "default" | "good" | "bad" | "warn" }) {
  const color = { default: "text-slate-900", good: "text-emerald-600", bad: "text-red-600", warn: "text-amber-600" }[tone];
  return (
    <div className="card card-pad">
      <div className="text-xs font-medium uppercase tracking-wide text-slate-500">{label}</div>
      <div className={`mt-1 text-xl font-semibold tabular-nums ${color}`}>{value}</div>
      {hint && <div className="mt-0.5 text-xs text-slate-500">{hint}</div>}
    </div>
  );
}

export function Empty({ children }: { children: React.ReactNode }) {
  return <div className="px-4 py-10 text-center text-sm text-slate-500">{children}</div>;
}

export function StatusBadge({ status }: { status: string }) {
  return status === "CANCELLED" ? (
    <span className="badge bg-slate-100 text-slate-500">Đã hủy</span>
  ) : (
    <span className="badge bg-emerald-50 text-emerald-700">Hoàn thành</span>
  );
}

export function PayBadge({ total, paid }: { total: number; paid: number }) {
  if (paid >= total) return <span className="badge bg-emerald-50 text-emerald-700">Đã trả đủ</span>;
  if (paid > 0) return <span className="badge bg-amber-50 text-amber-700">Trả một phần</span>;
  return <span className="badge bg-red-50 text-red-700">Chưa trả</span>;
}

export function Pager({ page, pages, base, params }: { page: number; pages: number; base: string; params: Record<string, string | undefined> }) {
  if (pages <= 1) return null;
  const href = (p: number) => {
    const q = new URLSearchParams();
    for (const [k, v] of Object.entries(params)) if (v) q.set(k, v);
    q.set("page", String(p));
    return `${base}?${q}`;
  };
  return (
    <div className="no-print flex items-center justify-end gap-2 border-t border-slate-100 px-3 py-2 text-sm">
      {page > 1 && <Link className="btn btn-sm" href={href(page - 1)}>‹ Trước</Link>}
      <span className="text-slate-500">Trang {page}/{pages}</span>
      {page < pages && <Link className="btn btn-sm" href={href(page + 1)}>Sau ›</Link>}
    </div>
  );
}

/** Bộ lọc khoảng ngày + tìm kiếm dạng GET form */
export function DateFilter({ from, to, q, extra, placeholder = "Tìm…" }: { from: string; to: string; q?: string; extra?: React.ReactNode; placeholder?: string }) {
  return (
    <form className="no-print mb-4 flex flex-wrap items-end gap-2">
      <div>
        <label className="label">Từ ngày</label>
        <input type="date" name="from" defaultValue={from} className="input" />
      </div>
      <div>
        <label className="label">Đến ngày</label>
        <input type="date" name="to" defaultValue={to} className="input" />
      </div>
      {q !== undefined && (
        <div className="min-w-48 flex-1">
          <label className="label">Tìm kiếm</label>
          <input name="q" defaultValue={q} placeholder={placeholder} className="input" />
        </div>
      )}
      {extra}
      <button className="btn">Lọc</button>
    </form>
  );
}
