import type { Metadata } from "next";
import { SettingsView } from "@/components/site/SettingsView";
import { SiteShell } from "@/components/site/SiteShell";
import { getSiteData } from "@/lib/content.server";

export const metadata: Metadata = { title: "Settings — Kavora News", robots: { index: false, follow: true } };

export default async function SettingsPage() {
  return <SiteShell data={await getSiteData()} page="settings"><SettingsView /></SiteShell>;
}
