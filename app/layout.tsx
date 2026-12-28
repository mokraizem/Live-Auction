import type { Metadata } from "next";
import localFont from "next/font/local";
import type { ReactNode } from "react";
import { Saleroom } from "../components/Saleroom.tsx";
import "./globals.css";

// Bricolage Grotesque, basic Latin only. Headings, prices, clocks and paddles.
const bricolage = localFont({ src: "./fonts/bricolage.woff2", weight: "500 800", variable: "--bricolage" });

export const metadata: Metadata = {
  title: "Live Auction",
  description: "Bid on old cameras, radios, lamps and toys, live, with play money.",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" className={bricolage.variable}>
      <body>
        <Saleroom>{children}</Saleroom>
      </body>
    </html>
  );
}
