import type { Metadata } from "next";
import { SavedView } from "@/components/site/SavedView";
import { SiteShell } from "@/components/site/SiteShell";
import { getSiteData } from "@/lib/content.server";

export const metadata: Metadata = { title: "Saved stories — Kavora News", robots: { index: false, follow: true } };

export default async function SavedPage() {
  return <SiteShell data={await getSiteData()} page="saved"><SavedView /></SiteShell>;
}
