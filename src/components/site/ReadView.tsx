"use client";

import { useEffect, useState } from "react";
import { SITE } from "@/lib/config";
import { fetchArticle } from "@/lib/live";
import { ArticleMarkup, type ArticleViewData } from "./ArticleMarkup";
import { useSite } from "./SiteProvider";
import { Empty, Skeleton } from "./ui";

/**
 * /read.html?s=<slug> — shows a story published in Kavora Studio before the
 * next static build has produced its /news/<slug>.html page.
 */
export function ReadView() {
  const { t, articles, query, now } = useSite();
  const [a, setA] = useState<ArticleViewData | null | undefined>(undefined);
  const slug = query.get("s") || "";

  useEffect(() => {
    if (!now) return; // wait for the client boot (query is read on mount)
    const known = articles.find((i) => i.slug === slug);
    if (known && known.url.startsWith("news/")) { location.replace(`/${known.url}`); return; }
    if (!slug) { setA(null); return; }
    let ok = true;
    fetchArticle(slug).then((d) => {
      if (!ok) return;
      if (!d) { setA(null); return; }
      document.documentElement.lang = d.lang;
      setA({
        slug: d.slug, title: d.title, summary: d.summary || "", lang: d.lang, category: d.category, image: d.image_url || "",
        image_caption: d.image_caption || "", youtube_id: d.youtube_id || "", author: d.author_name || "Kavora News",
        published: d.published_at, body_html: d.body_html, url: `${SITE.url}/read.html?s=${encodeURIComponent(d.slug)}`,
      });
    });
    return () => { ok = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [slug, !!now]);

  const title = <title>{a ? `${a.title} | Kavora News` : "Kavora News"}</title>;
  if (a === undefined) {
    return <div className="wrap">{title}<div className="article-wrap"><div><Skeleton h={40} /><br /><Skeleton h={380} /><br /><Skeleton h={200} /></div><aside className="sidebar"><Skeleton h={320} /></aside></div></div>;
  }
  if (a === null) {
    return <div className="wrap">{title}<Empty icon="🗞️" title={t("notFound")}><br /><a className="btn" href="/">← Kavora News</a></Empty></div>;
  }
  return <div style={{ ["--c" as string]: `var(--c-${a.category}, var(--brand))` }}>{title}<ArticleMarkup a={a} /></div>;
}
