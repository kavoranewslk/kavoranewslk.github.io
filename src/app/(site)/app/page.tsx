import type { Metadata } from "next";
import { AppDownload } from "@/components/site/AppDownload";
import { SiteShell } from "@/components/site/SiteShell";
import { getSiteData } from "@/lib/content.server";

const title = "Kavora News App — Android, Windows, Linux | Download";
const description = "Download the free Kavora News app: breaking news alerts, home screen widget, offline reading. Android, Windows and Linux. Kavora News app එක නොමිලේ download කරන්න.";

export const metadata: Metadata = {
  title,
  description,
  alternates: { canonical: "/app.html" },
  openGraph: { type: "website", siteName: "Kavora News", title, description, url: "/app.html", images: ["/assets/img/og-image.png"] },
};

export default async function AppPage() {
  return <SiteShell data={await getSiteData()} page="app"><AppDownload /></SiteShell>;
}
