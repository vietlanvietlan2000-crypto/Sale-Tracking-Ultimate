import type { Metadata, Viewport } from "next";
import { cookies } from "next/headers";
import "@fontsource/be-vietnam-pro/400.css";
import "@fontsource/be-vietnam-pro/500.css";
import "@fontsource/be-vietnam-pro/600.css";
import "@fontsource/be-vietnam-pro/700.css";
import "@fontsource/be-vietnam-pro/900-italic.css";
import "@fontsource/baloo-2/700.css";
import "@fontsource/baloo-2/800.css";
import "./globals.css";
import Background from "@/components/Background";
import { I18nProvider } from "@/components/I18nProvider";
import { FX_COOKIE, THEME_COOKIE, isTheme } from "@/lib/i18n";
import { getI18n } from "@/lib/i18n-server";

export const metadata: Metadata = {
  title: "Sale Tracking Ultimate",
  description: "Quản lý bán hàng, nhập hàng, sổ quỹ và công nợ",
  robots: { index: false, follow: false },
};

export async function generateViewport(): Promise<Viewport> {
  const lyn = (await cookies()).get(THEME_COOKIE)?.value === "lyn";
  return {
    width: "device-width", initialScale: 1, viewportFit: "cover",
    themeColor: lyn ? "#e01050" : [{ media: "(prefers-color-scheme: light)", color: "#ffffff" }, { media: "(prefers-color-scheme: dark)", color: "#080c16" }],
  };
}

// Chưa chọn sáng/tối thì theo cài đặt của máy; chạy trước khi vẽ trang để không bị nháy màu
const followDevice = `if(!document.documentElement.dataset.theme)document.documentElement.dataset.theme=matchMedia("(prefers-color-scheme: dark)").matches?"dark":"light"`;

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const { locale } = await getI18n();
  const jar = await cookies();
  const theme = jar.get(THEME_COOKIE)?.value;
  return (
    <html lang={locale} data-theme={isTheme(theme) ? theme : undefined} data-fx={jar.get(FX_COOKIE)?.value === "off" ? "off" : undefined} suppressHydrationWarning>
      <body>
        <script dangerouslySetInnerHTML={{ __html: followDevice }} />
        <Background />
        <I18nProvider locale={locale}>{children}</I18nProvider>
      </body>
    </html>
  );
}
