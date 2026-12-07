"use client";

import { useEffect, useMemo, useState } from "react";
import type { ArticleItem } from "@/lib/types";
import { searchArticles } from "./Overlays";
import { useSite } from "./SiteProvider";
import { AppBand, LankaToday, Sidebar, TvBand } from "./Widgets";
import { Card, Empty, HeroCard, Kicker, ListItem, SectionHead, Thumb, TimeAgo, VideoCard, articleHref, catStyle, gridCls } from "./ui";

export const HOME_TITLE = "Kavora News | කවෝරා නිවුස් — ශ්‍රී ලංකාවේ නවතම පුවත්";

/** The home route: front page, ?cat=<section>, ?q=<search>, ?cat=videos. */
export function HomeView() {
  const { query, t } = useSite();
  const cat = query.get("cat") || "";
  const q = query.get("q") || "";

  const sub = q ? `${t("results")}: “${q}”` : cat === "videos" ? t("videoNews") : cat ? t(cat) : "";
  // React 19 hoists <title> into <head>; it follows the current section/search.
  const title = <title>{sub ? `${sub} — Kavora News` : HOME_TITLE}</title>;

  if (cat === "videos") return <>{title}<VideosPage /></>;
  if (q || cat) return <>{title}<ListPage cat={cat} q={q} /></>;
  return <>{title}<FrontPage /></>;
}

function OtherLang() {
  const { t, lang, setLang } = useSite();
  return (
    <div className="wrap"><Empty icon="📰" title={t("noneLang")}>
      <br /><button className="btn ghost" onClick={() => setLang(lang === "si" ? "en" : "si")}>{t("seeOther")}</button>
    </Empty></div>
  );
}

function Paginated({ items, step }: { items: ArticleItem[]; step: number }) {
  const { t } = useSite();
  const [n, setN] = useState(step);
  useEffect(() => setN(step), [items, step]);
  return (
    <>
      <div className="grid">{items.slice(0, n).map((i) => <Card key={i.id} item={i} />)}</div>
      {n < items.length ? <div className="load-more"><button className="btn ghost" onClick={() => setN((x) => x + step)}>{t("loadMore")}</button></div> : null}
    </>
  );
}

function FrontPage() {
  const { pool, t, now, builtAt } = useSite();
  const items = pool();

  const layout = useMemo(() => {
    const used = new Set<string>();
    const take = (n: number, pred: (i: ArticleItem) => boolean = () => true) => {
      const out: ArticleItem[] = [];
      for (const i of items) { if (out.length >= n) break; if (!used.has(i.id) && pred(i)) { used.add(i.id); out.push(i); } }
      return out;
    };
    const ref = now ?? Date.parse(builtAt);
    const recent = (i: ArticleItem) => ref - new Date(i.published).getTime() < 3 * 86400e3;
    const lead = take(1, (i) => i.featured && recent(i))[0] || take(1, (i) => !!i.image)[0] || take(1)[0];
    const side = take(4);
    const latest = take(6);
    const blocks: { cat: string; big: ArticleItem; rest: ArticleItem[] }[] = [];
    for (const c of new Set(items.map((i) => i.category))) {
      if (items.filter((i) => !used.has(i.id) && i.category === c).length < 2) continue;
      const big = take(1, (i) => i.category === c && !!i.image)[0] || take(1, (i) => i.category === c)[0];
      blocks.push({ cat: c, big, rest: take(4, (i) => i.category === c) });
    }
    const remaining = items.filter((i) => !used.has(i.id));
    return { lead, side, latest, blocks, remaining };
  }, [items, now, builtAt]);

  if (!items.length) return <OtherLang />;
  const { lead, side, latest, blocks, remaining } = layout;
  const hasMain = latest.length || blocks.length || remaining.length;

  return (
    <>
      <div className="wrap">
        <section className={`front ${side.length ? "" : "solo"}`}>
          <HeroCard item={lead} />
          {side.length ? (
            <aside className="top-rail">
              <div className="tr-h"><span className="live-dot" />{t("topStories")}</div>
              <ol>{side.map((i, n) => (
                <li key={i.id} style={catStyle(i.category)}>
                  <a href={articleHref(i)}>
                    {n === 0 && i.image ? <span className="tr-img"><Thumb item={i} /></span> : null}
                    <span className="tr-n">{n + 1}</span>
                    <span className="tr-t"><Kicker item={i} /><b>{i.title}</b><TimeAgo iso={i.published} /></span>
                  </a>
                </li>
              ))}</ol>
            </aside>
          ) : null}
        </section>
        <LankaToday strip />
        {hasMain ? (
          <div className="layout">
            <div>
              {latest.length ? (
                <section className="section"><SectionHead title={t("latest")} />
                  <div className={`grid ${gridCls(latest.length)}`}>{latest.map((i) => <Card key={i.id} item={i} />)}</div>
                </section>
              ) : null}
              {blocks.map(({ cat, big, rest }) => (
                <section key={cat} className="section" style={catStyle(cat)}>
                  <SectionHead title={t(cat)} more={`/?cat=${cat}`} />
                  <div className="cat-block"><Card item={big} kicker={false} /><div className="list">{rest.map((i) => <ListItem key={i.id} item={i} />)}</div></div>
                </section>
              ))}
              {remaining.length ? <section className="section"><SectionHead title={t("allNews")} /><Paginated items={remaining} step={9} /></section> : null}
            </div>
            <aside className="sidebar"><Sidebar items={items} lk={false} /></aside>
          </div>
        ) : (
          <section className="widget-row"><Sidebar items={items} row lk={false} /></section>
        )}
      </div>
      <TvBand />
      <div className="wrap"><AppBand /></div>
    </>
  );
}

function ListPage({ cat, q }: { cat: string; q: string }) {
  const { pool, t } = useSite();
  const all = pool();
  const items = q ? searchArticles(all, q, t) : all.filter((i) => i.category === cat);
  const title = q ? `${t("results")}: “${q}”` : t(cat);
  return (
    <div className="wrap"><div className="layout">
      <div>
        <div className="page-title"><div><h1>{title}</h1></div><span className="time-pill">{t("count", items.length)}</span></div>
        {items.length ? <Paginated items={items} step={12} /> : <Empty icon={q ? "🔍" : "🗞️"} title={q ? t("noResults") : t("noneYet")}>{q ? t("tryOther") : null}</Empty>}
      </div>
      <aside className="sidebar"><Sidebar items={all} cur={cat} /></aside>
    </div></div>
  );
}

function VideosPage() {
  const { vpool, pool, t, settings } = useSite();
  const v = vpool();
  return (
    <div className="wrap"><div className="layout">
      <div>
        <div className="page-title"><div><h1>{t("videoNews")}</h1></div><span className="time-pill">{v.length}</span></div>
        {v.length ? <div className="grid vgrid">{v.map((x) => <VideoCard key={x.youtube_id} v={x} />)}</div> : <Empty icon="🎬" title={t("noVideos")} />}
        {settings.social.youtube ? <div className="load-more"><a className="btn" href={settings.social.youtube} target="_blank" rel="noopener">{t("ytSub")}</a></div> : null}
      </div>
      <aside className="sidebar"><Sidebar items={pool()} cur="videos" /></aside>
    </div></div>
  );
}
