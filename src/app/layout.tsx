import type { Metadata, Viewport } from "next";
import { cookies } from "next/headers";
import "@fontsource/be-vietnam-pro/400.css";
import "@fontsource/be-vietnam-pro/500.css";
import "@fontsource/be-vietnam-pro/600.css";
import "@fontsource/be-vietnam-pro/700.css";
import "@fontsource-variable/space-grotesk/wght.css";
import "./globals.css";
import { I18nProvider } from "@/components/I18nProvider";
import { THEME_COOKIE } from "@/lib/i18n";
import { getI18n } from "@/lib/i18n-server";

export const metadata: Metadata = {
  title: "Sale Tracking Ultimate",
  description: "Quản lý bán hàng, nhập hàng, sổ quỹ và công nợ",
};

export const viewport: Viewport = { width: "device-width", initialScale: 1, viewportFit: "cover", themeColor: "#10263b" };

// Chưa chọn sáng/tối thì theo cài đặt của máy; chạy trước khi vẽ trang để không bị nháy màu
const followDevice = `if(!document.documentElement.dataset.theme)document.documentElement.dataset.theme=matchMedia("(prefers-color-scheme: dark)").matches?"dark":"light"`;

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const { locale } = await getI18n();
  const theme = (await cookies()).get(THEME_COOKIE)?.value;
  return (
    <html lang={locale} data-theme={theme === "dark" || theme === "light" ? theme : undefined} suppressHydrationWarning>
      <body>
        <script dangerouslySetInnerHTML={{ __html: followDevice }} />
        <I18nProvider locale={locale}>{children}</I18nProvider>
      </body>
    </html>
  );
}
