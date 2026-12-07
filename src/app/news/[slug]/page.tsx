import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ArticleMarkup } from "@/components/site/ArticleMarkup";
import { SiteShell } from "@/components/site/SiteShell";
import { SITE } from "@/lib/config";
import { getArticle, getArticles, getSiteData } from "@/lib/content.server";
import { absUrl } from "@/lib/format";
import { jsonLd } from "@/lib/metadata";

type Props = { params: Promise<{ slug: string }> };

export const dynamicParams = false;

/** One static HTML file per published story: /news/<slug>.html */
export async function generateStaticParams() {
  const arts = await getArticles();
  return arts.length ? arts.map((a) => ({ slug: a.slug })) : [{ slug: "_none" }];
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const a = await getArticle((await params).slug);
  if (!a) return { title: "Kavora News", robots: { index: false } };
  const url = `/${a.url}`;
  const image = a.image ? absUrl(a.image, SITE.url) : `${SITE.url}/assets/img/og-image.png`;
  return {
    title: `${a.title} | Kavora News`,
    description: a.summary,
    alternates: { canonical: url },
    openGraph: { type: "article", siteName: SITE.name, title: a.title, description: a.summary, url, images: [image], publishedTime: a.published, locale: a.lang === "si" ? "si_LK" : "en_LK" },
    twitter: { card: "summary_large_image", title: a.title, description: a.summary, images: [image] },
  };
}

export default async function ArticlePage({ params }: Props) {
  const a = await getArticle((await params).slug);
  if (!a) notFound();
  const url = `${SITE.url}/${a.url}`;
  const image = a.image ? absUrl(a.image, SITE.url) : `${SITE.url}/assets/img/og-image.png`;
  const ld = {
    "@context": "https://schema.org", "@type": "NewsArticle",
    headline: a.title, description: a.summary, image: [image], datePublished: a.published, dateModified: a.published,
    author: [{ "@type": "Person", name: a.author }],
    publisher: { "@type": "Organization", name: SITE.name, logo: { "@type": "ImageObject", url: `${SITE.url}/assets/img/icon-512.png` } },
    mainEntityOfPage: url, inLanguage: a.lang, articleSection: a.category,
    ...(a.youtube_id ? {
      video: {
        "@type": "VideoObject", name: a.title, description: a.summary || a.title, uploadDate: a.published,
        thumbnailUrl: [`https://i.ytimg.com/vi/${a.youtube_id}/hqdefault.jpg`], embedUrl: `https://www.youtube.com/embed/${a.youtube_id}`,
      },
    } : {}),
  };
  const crumbs = {
    "@context": "https://schema.org", "@type": "BreadcrumbList",
    itemListElement: [
      { "@type": "ListItem", position: 1, name: "Kavora News", item: `${SITE.url}/` },
      { "@type": "ListItem", position: 2, name: a.category, item: `${SITE.url}/?cat=${a.category}` },
      { "@type": "ListItem", position: 3, name: a.title, item: url },
    ],
  };
  return (
    <SiteShell data={await getSiteData()} page="article" articleCat={a.category}>
      <script type="application/ld+json" dangerouslySetInnerHTML={jsonLd(ld)} />
      <script type="application/ld+json" dangerouslySetInnerHTML={jsonLd(crumbs)} />
      <ArticleMarkup a={{ ...a, url }} />
    </SiteShell>
  );
}
