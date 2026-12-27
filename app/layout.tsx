import type { Metadata } from "next";
import localFont from "next/font/local";
import type { ReactNode } from "react";
import "./globals.css";

// Archivo at its widest, basic Latin only. Headings, prices, clocks and paddles.
const wide = localFont({ src: "./fonts/archivo-wide.woff2", weight: "500 800", variable: "--wide" });

export const metadata: Metadata = {
  title: "Live Auction",
  description: "Bid on old cameras, radios, lamps and toys, live, with play money.",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" className={wide.variable}>
      <body>{children}</body>
    </html>
  );
}
