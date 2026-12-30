"use client";
import { BarChart3, Calculator, CalendarClock, Factory, LayoutDashboard, LogOut, Menu, Package, PackagePlus, Plus, Receipt, Settings, Truck, Users, Wallet, X } from "lucide-react";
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
      { href: "/dat-hang", label: "Đặt trước|menu", icon: CalendarClock },
      { href: "/mua-hang", label: "Đơn mua|menu", icon: PackagePlus },
      { href: "/so-quy", label: "Sổ quỹ", icon: Wallet },
      { href: "/tinh-gia", label: "Tính giá order|menu", icon: Calculator },
    ],
  },
  {
    title: "Danh mục",
    items: [
      { href: "/san-pham", label: "Sản phẩm & kho", icon: Package },
      { href: "/khach-hang", label: "Khách hàng|menu", icon: Users },
      { href: "/nha-cung-cap", label: "Nhà cung cấp|menu", icon: Factory },
      { href: "/van-chuyen", label: "Vận chuyển|menu", icon: Truck },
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
const tabs: Item[] = [groups[0].items[0], groups[0].items[1], groups[0].items[4]];

export default function Nav({ shopName, userName, isAdmin, logout }: { shopName: string; userName: string; isAdmin: boolean; logout: () => Promise<void> }) {
  const path = usePathname();
  const { t } = useI18n();
  const [open, setOpen] = useState(false);
  const active = (href: string) => (href === "/" ? path === "/" : path.startsWith(href));
  // Màn hình tạo đơn có thanh thanh toán riêng ở đáy
  const creating = path.endsWith("/moi");

  const visible = (items: Item[]) => items.filter((i) => isAdmin || !i.adminOnly);

  const brand = (
    <Link href="/" className="flex min-w-0 items-center gap-3">
      <img src="/icon-192.png" alt="" className="size-10 rounded-xl shadow-[0_3px_10px_rgba(var(--fx),.35)] lg:size-11 lyn:hidden" />
      <img src="/icon-lyn.png" alt="LYN authentic" className="logo-lyn hidden h-11 w-auto shrink-0 lg:h-14 lyn:block" />
      <span className="min-w-0 lyn:max-lg:hidden">
        <span className="brand-name neon block truncate pr-1 text-base lg:text-xl">{shopName}</span>
        <span className="block truncate text-xs font-semibold text-accent-text">Sale Tracking Ultimate</span>
      </span>
    </Link>
  );
  const account = (
    <>
      <span className="min-w-0 flex-1 text-sm lg:text-right">
        <span className="block truncate font-semibold">{userName}</span>
        <span className="flex items-center gap-1.5 text-xs text-muted lg:justify-end"><span className="size-2 rounded-full bg-good shadow-[0_0_8px_var(--good)]" />{t(isAdmin ? "Quản trị" : "Nhân viên")}</span>
      </span>
      <form action={logout}>
        <button className="icon-btn size-9 border border-line bg-surface text-muted hover:border-bad hover:text-bad [&_svg]:size-[18px]" aria-label={t("Đăng xuất")} title={t("Đăng xuất")}><LogOut /></button>
      </form>
    </>
  );
  const tabClass = (on: boolean) => `flex flex-col items-center justify-center gap-1 text-[11px] font-semibold ${on ? "text-accent-text" : "text-muted"}`;
  const tab = (i: Item) => (
    <Link key={i.href} href={i.href} aria-current={active(i.href) ? "page" : undefined} className={tabClass(active(i.href))}>
      <i.icon className="size-5" />
      {t(i.label)}
    </Link>
  );

  return (
    <>
      <header className="topbar no-print sticky top-0 z-30 border-b border-line bg-head pt-[env(safe-area-inset-top)] shadow-[var(--shadow)]">
        <div className="mx-auto max-w-[1500px] px-4 py-2 sm:px-6">
          <div className="flex items-center justify-between gap-4">
            {brand}
            <div className="flex shrink-0 items-center gap-4">
              <div className="hidden max-w-60 items-center gap-3 lg:flex">{account}</div>
              <Preferences />
            </div>
          </div>
          <nav className="seg mt-2 hidden w-full lg:flex">
            {groups.flatMap((g) => visible(g.items)).map((i) => (
              <Link key={i.href} href={i.href} aria-current={active(i.href) ? "page" : undefined} className="seg-item h-9 flex-auto px-1.5">
                <i.icon className="max-xl:hidden" />
                {t(i.label)}
              </Link>
            ))}
          </nav>
        </div>
      </header>

      {open && <div className="no-print fixed inset-0 z-40 bg-black/60 lg:hidden" onClick={() => setOpen(false)} />}
      <aside className={`no-print fixed inset-y-0 left-0 z-50 flex w-72 flex-col border-r border-line bg-surface transition-[translate,visibility] duration-200 lg:hidden ${open ? "" : "invisible -translate-x-full"}`}>
        <div className="flex items-center justify-between gap-3 px-4 pb-3 pt-[max(1rem,env(safe-area-inset-top))]" onClick={() => setOpen(false)}>
          {brand}
          <button type="button" className="icon-btn -mr-2 text-muted hover:bg-raised" aria-label={t("Đóng")}><X /></button>
        </div>
        <nav className="flex-1 space-y-4 overflow-y-auto px-3 py-2">
          {groups.map((g) => (
            <div key={g.title}>
              <div className="px-3 pb-1.5 text-xs font-bold uppercase tracking-wide text-muted">{t(g.title)}</div>
              {visible(g.items).map((i) => (
                <Link
                  key={i.href}
                  href={i.href}
                  onClick={() => setOpen(false)}
                  aria-current={active(i.href) ? "page" : undefined}
                  className={`flex h-11 items-center gap-3 rounded-xl border px-3 text-sm font-semibold ${active(i.href) ? "border-accent bg-accent-soft text-accent-text" : "border-transparent hover:bg-raised"}`}
                >
                  <i.icon className="size-[18px]" />
                  {t(i.label)}
                </Link>
              ))}
            </div>
          ))}
        </nav>
        <div className="flex items-center gap-3 border-t border-line p-4 pb-[max(1rem,env(safe-area-inset-bottom))]">{account}</div>
      </aside>

      {!creating && (
        <nav className="topbar no-print fixed inset-x-0 bottom-0 z-30 grid h-[calc(4rem+env(safe-area-inset-bottom))] grid-cols-5 border-t border-line bg-surface pb-[env(safe-area-inset-bottom)] lg:hidden">
          {tabs.slice(0, 2).map(tab)}
          <Link href="/ban-hang/moi" aria-label={t("Tạo đơn bán")} className="btn btn-primary m-auto size-12 px-0 [&_svg]:size-6"><Plus /></Link>
          {tab(tabs[2])}
          <button type="button" onClick={() => setOpen(true)} className={tabClass(false)}>
            <Menu className="size-5" />
            Menu
          </button>
        </nav>
      )}
    </>
  );
}
