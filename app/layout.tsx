import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import { cookies } from "next/headers";
import type { ReactNode } from "react";
import { Site } from "../components/Site.tsx";
import { readLots, readSold } from "../lib/lots.ts";
import { Saleroom } from "../components/Saleroom.tsx";
import "./globals.css";

// Bricolage Grotesque, basic Latin only. Headings, prices, clocks and paddles.
const bricolage = localFont({ src: "./fonts/bricolage.woff2", weight: "500 800", variable: "--bricolage" });

export const metadata: Metadata = {
  title: "Going Twice",
  description: "A live auction for old cameras, radios, lamps and toys, with play money.",
};

// Phones lay the page out as wide as a PC window and shrink it to the screen, so they show the very same page. Pinch to zoom in.
export const viewport: Viewport = { width: 1240, initialScale: undefined }; // undefined takes away the default of 1, which would open the page zoomed in

export default async function RootLayout({ children }: { children: ReactNode }) {
  // If the server is away, the page itself says so.
  const [lots, sold] = await Promise.all([readLots(), readSold()]).catch(() => [[], []]);
  const theme = (await cookies()).get("theme")?.value;
  return (
    <html lang="en" data-theme={theme === "dark" || theme === "light" ? theme : undefined} className={bricolage.variable}>
      <body>
        <Saleroom>
          <Site firstLots={lots} firstSold={sold}>
            {children}
          </Site>
        </Saleroom>
      </body>
    </html>
  );
}
