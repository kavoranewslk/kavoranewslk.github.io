import type { Metadata } from "next";
import { ReadView } from "@/components/site/ReadView";
import { SiteShell } from "@/components/site/SiteShell";
import { getSiteData } from "@/lib/content.server";

export const metadata: Metadata = { robots: { index: false, follow: true } };

export default async function ReadPage() {
  return <SiteShell data={await getSiteData()} page="read"><ReadView /></SiteShell>;
}
