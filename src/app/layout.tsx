import type { Metadata, Viewport } from "next";
import { Archivo, DM_Sans } from "next/font/google";
import "./globals.css";

const display = Archivo({ subsets: ["latin"], weight: ["700", "800"], variable: "--font-display" });
const text = DM_Sans({ subsets: ["latin"], variable: "--font-text" });

export const metadata: Metadata = {
  title: "Loft · Dorm room planner",
  description: "Plan a Boston College dorm room in 3D with real dimensions, your style, BC's rules and a shared shopping list.",
};
export const viewport: Viewport = { width: "device-width", initialScale: 1, viewportFit: "cover" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${display.variable} ${text.variable}`}>
      <body>{children}</body>
    </html>
  );
}
