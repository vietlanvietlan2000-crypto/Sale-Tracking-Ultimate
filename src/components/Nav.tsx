"use client";
import { BarChart3, LayoutDashboard, LogOut, Menu, Package, PackagePlus, Plus, Receipt, Settings, Truck, Users, Wallet, X } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import type { Key } from "@/lib/i18n";
import { useI18n } from "./I18nProvider";
import Preferences from "./Preferences";

type Item = { href: string; label: Key; icon: typeof Menu; adminOnly?: boolean };
const groups: { title: Key; items: Item[] }[] = [
  {
    title: "Giao dịch",
    items: [
      { href: "/", label: "Tổng quan", icon: LayoutDashboard },
      { href: "/ban-hang", label: "Đơn bán|menu", icon: Receipt },
      { href: "/mua-hang", label: "Đơn mua|menu", icon: PackagePlus },
      { href: "/so-quy", label: "Sổ quỹ", icon: Wallet },
    ],
  },
  {
    title: "Danh mục",
    items: [
      { href: "/san-pham", label: "Sản phẩm & kho", icon: Package },
      { href: "/khach-hang", label: "Khách hàng|menu", icon: Users },
      { href: "/nha-cung-cap", label: "Nhà cung cấp|menu", icon: Truck },
    ],
  },
  {
    title: "Quản lý",
    items: [
      { href: "/bao-cao", label: "Báo cáo", icon: BarChart3, adminOnly: true },
      { href: "/cai-dat", label: "Cài đặt", icon: Settings },
    ],
  },
];
const tabs: Item[] = [groups[0].items[0], groups[0].items[1], groups[0].items[3]];

export default function Nav({ shopName, userName, isAdmin, logout }: { shopName: string; userName: string; isAdmin: boolean; logout: () => Promise<void> }) {
  const path = usePathname();
  const { t } = useI18n();
  const [open, setOpen] = useState(false);
  const active = (href: string) => (href === "/" ? path === "/" : path.startsWith(href));
  // Màn hình tạo đơn có thanh thanh toán riêng ở đáy
  const creating = path.endsWith("/moi");

  const tab = (i: Item) => (
    <Link key={i.href} href={i.href} aria-current={active(i.href) ? "page" : undefined} className={`flex flex-col items-center justify-center gap-1 text-[11px] font-medium ${active(i.href) ? "text-accent" : "text-white/70"}`}>
      <i.icon className="size-5" />
      {t(i.label)}
    </Link>
  );

  return (
    <>
      <header className="no-print sticky top-0 z-30 flex items-center justify-between gap-2 bg-side px-4 pb-2 pt-[max(0.5rem,env(safe-area-inset-top))] text-white lg:hidden">
        <Link href="/" className="flex min-w-0 items-center gap-2.5">
          <img src="/icon-192.png" alt="" className="size-9 rounded-xl" />
          <span className="truncate font-display font-semibold">{shopName}</span>
        </Link>
        <Preferences />
      </header>

      {open && <div className="no-print fixed inset-0 z-40 bg-[#050c13]/60 lg:hidden" onClick={() => setOpen(false)} />}
      <aside className={`no-print fixed inset-y-0 left-0 z-50 flex w-72 flex-col bg-side text-white transition-[translate,visibility] duration-200 lg:visible lg:w-64 lg:translate-x-0 dark:border-r dark:border-line ${open ? "" : "invisible -translate-x-full"}`}>
        <div className="flex items-center gap-3 px-5 pb-4 pt-[max(1.25rem,env(safe-area-inset-top))]">
          <img src="/icon-192.png" alt="" className="size-10 rounded-xl" />
          <div className="min-w-0 flex-1">
            <div className="truncate font-display font-semibold">{shopName}</div>
            <div className="text-xs text-white/60">Sale Tracking Ultimate</div>
          </div>
          <button type="button" className="icon-btn -mr-2 text-white/70 hover:bg-white/10 lg:hidden" onClick={() => setOpen(false)} aria-label={t("Đóng")}><X /></button>
        </div>
        <nav className="flex-1 space-y-5 overflow-y-auto px-3 py-2">
          {groups.map((g) => (
            <div key={g.title}>
              <div className="px-3 pb-1.5 text-xs text-white/60">{t(g.title)}</div>
              {g.items.filter((i) => isAdmin || !i.adminOnly).map((i) => (
                <Link
                  key={i.href}
                  href={i.href}
                  onClick={() => setOpen(false)}
                  aria-current={active(i.href) ? "page" : undefined}
                  className={`flex h-11 items-center gap-3 rounded-xl px-3 text-sm font-medium transition-colors lg:h-10 ${active(i.href) ? "bg-accent text-navy" : "text-white/75 hover:bg-white/10 hover:text-white"}`}
                >
                  <i.icon className="size-[18px]" />
                  {t(i.label)}
                </Link>
              ))}
            </div>
          ))}
        </nav>
        <div className="space-y-3 border-t border-white/10 p-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
          <div className="hidden lg:block"><Preferences /></div>
          <div className="flex items-center gap-3">
            <div className="flex size-9 shrink-0 items-center justify-center rounded-full bg-white/15 font-display text-sm font-semibold uppercase">{userName.slice(0, 1)}</div>
            <div className="min-w-0 flex-1">
              <div className="truncate text-sm font-medium">{userName}</div>
              <div className="text-xs text-white/60">{t(isAdmin ? "Quản trị" : "Nhân viên")}</div>
            </div>
            <form action={logout}>
              <button className="icon-btn text-white/70 hover:bg-white/10 hover:text-white" aria-label={t("Đăng xuất")} title={t("Đăng xuất")}><LogOut /></button>
            </form>
          </div>
        </div>
      </aside>

      {!creating && (
        <nav className="no-print fixed inset-x-0 bottom-0 z-30 grid h-[calc(4rem+env(safe-area-inset-bottom))] grid-cols-5 bg-side pb-[env(safe-area-inset-bottom)] lg:hidden dark:border-t dark:border-line">
          {tabs.slice(0, 2).map(tab)}
          <Link href="/ban-hang/moi" aria-label={t("Tạo đơn bán")} className="m-auto flex size-12 items-center justify-center rounded-2xl bg-accent text-navy transition-transform active:scale-90">
            <Plus className="size-6" />
          </Link>
          {tab(tabs[2])}
          <button type="button" onClick={() => setOpen(true)} className="flex flex-col items-center justify-center gap-1 text-[11px] font-medium text-white/70">
            <Menu className="size-5" />
            Menu
          </button>
        </nav>
      )}
    </>
  );
}
