import type { Metadata } from "next";
import { HomeView } from "@/components/site/HomeView";
import { SiteShell } from "@/components/site/SiteShell";
import { SITE } from "@/lib/config";
import { getSiteData } from "@/lib/content.server";
import { jsonLd } from "@/lib/metadata";

export const metadata: Metadata = {
  description: "Kavora News — ශ්‍රී ලංකාවේ නවතම පුවත්, ලෝක පුවත්, ව්‍යාපාර, ක්‍රීඩා සහ තාක්ෂණ පුවත් සිංහලෙන් සහ ඉංග්‍රීසියෙන් එකම තැනකින්. Sri Lanka's latest news in Sinhala and English.",
  alternates: { canonical: "/" },
  openGraph: {
    type: "website", siteName: SITE.name, url: "/", title: "Kavora News — ශ්‍රී ලංකාවේ නවතම පුවත්",
    description: "Sri Lanka's latest news & features in Sinhala and English.", images: ["/assets/img/og-image.png"],
  },
};

const LD = {
  "@context": "https://schema.org", "@type": "WebSite", name: SITE.name, url: `${SITE.url}/`,
  publisher: { "@type": "Organization", name: SITE.name, logo: `${SITE.url}/assets/img/brand/kavora-logo.png` },
  potentialAction: { "@type": "SearchAction", target: `${SITE.url}/?q={query}`, "query-input": "required name=query" },
};

export default async function HomePage() {
  return (
    <SiteShell data={await getSiteData()} page="home">
      <script type="application/ld+json" dangerouslySetInnerHTML={jsonLd(LD)} />
      <HomeView />
    </SiteShell>
  );
}
