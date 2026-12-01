import type { Metadata } from "next";
import "./globals.css";
export const metadata: Metadata = {
  title: "Our Atlas · 我们的地图",
  description: "两个人的旅行与回忆手记",
  robots: { index: false, follow: false },
  referrer: "same-origin",
};
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="zh-CN">
      <body>{children}</body>
    </html>
  );
}
