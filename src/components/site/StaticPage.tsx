import type { Metadata } from "next";
import { PAGES } from "@/content/pages";
import { getSiteData } from "@/lib/content.server";
import { SiteShell } from "./SiteShell";
import { TipForm } from "./TipForm";

export const staticMetadata = (key: keyof typeof PAGES): Metadata => ({
  title: PAGES[key].title,
  description: PAGES[key].description,
  alternates: { canonical: `/${key}.html` },
  openGraph: { type: "website", siteName: "Kavora News", title: PAGES[key].title, description: PAGES[key].description, url: `/${key}.html`, images: ["/assets/img/og-image.png"] },
});

/** About / Privacy / Terms / Contact. */
export async function StaticPage({ name }: { name: keyof typeof PAGES }) {
  const [before, after] = PAGES[name].html.split("<!--TIP-->");
  return (
    <SiteShell data={await getSiteData()} page="static">
      <div className="wrap">
        {after === undefined ? <div className="page prose" dangerouslySetInnerHTML={{ __html: before }} /> : (
          <div className="page prose">
            <div style={{ display: "contents" }} dangerouslySetInnerHTML={{ __html: before }} />
            <TipForm />
            <div style={{ display: "contents" }} dangerouslySetInnerHTML={{ __html: after }} />
          </div>
        )}
      </div>
    </SiteShell>
  );
}
