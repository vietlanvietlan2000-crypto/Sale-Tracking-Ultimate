import type { Metadata, Viewport } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Sale Tracking Ultimate",
  description: "Quản lý bán hàng, nhập hàng, sổ quỹ và công nợ",
};

export const viewport: Viewport = { width: "device-width", initialScale: 1, themeColor: "#1f5ad6" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="vi">
      <body>{children}</body>
    </html>
  );
}
