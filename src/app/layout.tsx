import type { Metadata, Viewport } from "next";
import "./globals.css";
export const metadata: Metadata = {
  title: "ArrowSlide — A mindful arrow puzzle",
  description: "Untangle the arrows, clear the board, and sharpen your focus. Play ArrowSlide free in your browser.",
  applicationName: "ArrowSlide",
  keywords: ["arrow puzzle", "brain game", "logic puzzle", "free online game"],
  openGraph: { title: "ArrowSlide", description: "A fresh little challenge for your brain.", type: "website" },
  robots: { index: true, follow: true }
};
export const viewport: Viewport = { themeColor: "#f5f8fc", width: "device-width", initialScale: 1 };
export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="en"><body>{children}</body></html>;
}