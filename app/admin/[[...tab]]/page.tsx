import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Admin } from "../Admin.tsx";
import { tabs, type Tab } from "../tabs.ts";

export const metadata: Metadata = { title: "Admin, Going Twice", robots: { index: false } };

export default async function Page({ params }: { params: Promise<{ tab?: string[] }> }) {
  const { tab = ["overview"] } = await params;
  if (tab.length > 1 || !Object.hasOwn(tabs, tab[0]!)) notFound();
  return <Admin tab={tab[0] as Tab} />;
}
