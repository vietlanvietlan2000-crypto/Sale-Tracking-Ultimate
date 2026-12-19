"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";

const items = [
  { href: "/", label: "Tổng quan", icon: "📊" },
  { href: "/ban-hang", label: "Đơn bán", icon: "🧾" },
  { href: "/mua-hang", label: "Đơn mua", icon: "📦" },
  { href: "/so-quy", label: "Sổ quỹ", icon: "💰" },
  { href: "/san-pham", label: "Sản phẩm & kho", icon: "🏷️" },
  { href: "/khach-hang", label: "Khách hàng", icon: "👥" },
  { href: "/nha-cung-cap", label: "Nhà cung cấp", icon: "🏭" },
  { href: "/bao-cao", label: "Báo cáo", icon: "📈", adminOnly: true },
  { href: "/cai-dat", label: "Cài đặt", icon: "⚙️" },
];

export default function Nav({ shopName, userName, isAdmin, logout }: { shopName: string; userName: string; isAdmin: boolean; logout: () => Promise<void> }) {
  const path = usePathname();
  const [open, setOpen] = useState(false);
  const active = (href: string) => (href === "/" ? path === "/" : path.startsWith(href));
  return (
    <>
      <header className="no-print sticky top-0 z-30 flex items-center justify-between border-b border-slate-200 bg-white px-4 py-3 lg:hidden">
        <button className="btn btn-sm" onClick={() => setOpen(!open)} aria-label="Mở menu">☰</button>
        <span className="font-semibold">{shopName}</span>
        <Link href="/ban-hang/moi" className="btn btn-primary btn-sm">+ Bán</Link>
      </header>
      {open && <div className="no-print fixed inset-0 z-30 bg-black/30 lg:hidden" onClick={() => setOpen(false)} />}
      <aside
        className={`no-print fixed inset-y-0 left-0 z-40 flex w-60 flex-col border-r border-slate-200 bg-white transition-transform lg:translate-x-0 ${open ? "translate-x-0" : "-translate-x-full"}`}
      >
        <div className="flex items-center gap-2 border-b border-slate-100 px-4 py-4">
          <img src="/icon-192.png" alt="" className="h-8 w-8 rounded-lg" />
          <div className="min-w-0">
            <div className="truncate text-sm font-semibold">{shopName}</div>
            <div className="text-xs text-slate-500">Sale Tracking Ultimate</div>
          </div>
        </div>
        <nav className="flex-1 space-y-0.5 overflow-y-auto p-2">
          {items.filter((i) => isAdmin || !i.adminOnly).map((i) => (
            <Link
              key={i.href}
              href={i.href}
              onClick={() => setOpen(false)}
              className={`flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm ${active(i.href) ? "bg-brand-50 font-semibold text-brand-700" : "text-slate-600 hover:bg-slate-50"}`}
            >
              <span className="w-5 text-center">{i.icon}</span>
              {i.label}
            </Link>
          ))}
        </nav>
        <div className="border-t border-slate-100 p-3 text-sm">
          <div className="mb-2 truncate text-slate-500">👤 {userName}</div>
          <form action={logout}>
            <button className="btn btn-sm w-full">Đăng xuất</button>
          </form>
        </div>
      </aside>
    </>
  );
}
