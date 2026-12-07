"use client";

import { useEffect, useState } from "react";
import { Icon } from "@/components/icons";
import { fullDate, ytThumb } from "@/lib/format";
import { CITY_NAMES } from "@/lib/i18n";
import { CITIES, fetchPopular, getLankaToday, wxInfo, type Rates, type Weather } from "@/lib/live";
import type { ArticleItem, Lang } from "@/lib/types";
import { useSite } from "./SiteProvider";
import { A, Img, ListItem, Skeleton, SocialLinks, TimeAgo, articleHref } from "./ui";

/* ---------------------------------------------------------------- most read */

export function MostRead({ lang: forLang, exclude }: { lang?: Lang; exclude?: string }) {
  const site = useSite();
  const l = forLang || site.lang;
  const [pop, setPop] = useState<{ slug: string; views: number }[] | null | undefined>(undefined);
  useEffect(() => { let ok = true; fetchPopular(l).then((d) => ok && setPop(d)); return () => { ok = false; }; }, [l]);

  if (pop === undefined) return <section className="widget most-read"><h3>{site.t("mostRead")}</h3><ol className="mr-list"><li className="sk" style={{ height: 120, listStyle: "none" }} /></ol></section>;

  const bySlug = new Map(site.articles.map((a) => [a.slug, a]));
  let list: ArticleItem[] = (pop || []).flatMap((p) => { const a = bySlug.get(p.slug); return a ? [{ ...a, views: p.views }] : []; });
  if (!list.length) list = [...site.pool(l)].sort((a, b) => (b.views || 0) - (a.views || 0));
  list = list.filter((i) => i.slug !== exclude).slice(0, 5);
  if (!list.length) return null;
  return (
    <section className="widget most-read"><h3>{site.t("mostRead")}</h3>
      <ol className="mr-list">
        {list.map((i, n) => (
          <li key={i.id}><span className="n">{n + 1}</span><a href={articleHref(i)}>{i.title}</a>
            {i.views ? <small>{site.t("views", i.views.toLocaleString("en-US"))}</small> : null}</li>
        ))}
      </ol>
    </section>
  );
}

/* ---------------------------------------------------------------- Sri Lanka today */

const CURRENCIES: [string, string][] = [["USD", "🇺🇸"], ["EUR", "🇪🇺"], ["GBP", "🇬🇧"], ["INR", "🇮🇳"], ["AED", "🇦🇪"], ["JPY", "🇯🇵"]];

export function LankaToday({ strip = false }: { strip?: boolean }) {
  const { t, lang, now } = useSite();
  const [d, setD] = useState<[Weather[] | null, Rates | null] | null>(null);
  useEffect(() => { getLankaToday().then(setD); }, []);
  if (d && !d[0] && !d[1]) return null;
  const [wx, fx] = d || [null, null];
  const date = <div className="lk-date" suppressHydrationWarning>{now ? fullDate(lang, new Date(now)) : ""}</div>;
  const body = !d ? <Skeleton h={strip ? 64 : 150} /> : (
    <>
      {wx ? <>
        <div className="lk-h">{t("weather")}</div>
        <ul className="wx">{wx.map((w, i) => {
          const k = wxInfo(w.c);
          return (
            <li key={CITIES[i][0]} title={`${lang === "si" ? k[1] : k[2]}${w.p != null ? ` · ☔ ${w.p}%` : ""}`}>
              <span className="ic">{k[0]}</span><b>{CITY_NAMES[lang][CITIES[i][0]]}</b><span className="tmp">{Math.round(w.t)}°</span><small>{Math.round(w.hi)}° / {Math.round(w.lo)}°</small>
            </li>
          );
        })}</ul>
      </> : null}
      {fx ? <>
        <div className="lk-h">{t("rates")} <small>{t("ratesNote")}</small></div>
        <ul className="fx">{CURRENCIES.map(([c, f]) => {
          const v = fx.lkr / (fx.r[c] || 1);
          return <li key={c}><span>{f} {c}</span><b>{v >= 10 ? v.toFixed(2) : v.toFixed(3)}</b></li>;
        })}</ul>
      </> : null}
    </>
  );
  if (strip) return <section className="lk-today lk-strip"><div className="lk-title"><h3>{t("lkToday")}</h3>{date}</div><div className="lk-body">{body}</div></section>;
  return <section className="widget lk-today"><h3>{t("lkToday")}</h3>{date}<div className="lk-body">{body}</div></section>;
}

/* ---------------------------------------------------------------- sidebar */

export function Sidebar({ items, row = false, lk = true, cur = "" }: { items: ArticleItem[]; row?: boolean; lk?: boolean; cur?: string }) {
  const { t } = useSite();
  const counts = new Map<string, number>();
  items.forEach((i) => counts.set(i.category, (counts.get(i.category) || 0) + 1));
  return (
    <>
      {items.length && !row ? (
        <section className="widget"><h3>{t("latest")}</h3><ol className="latest-list">
          {items.slice(0, 8).map((i) => <li key={i.id}><a href={articleHref(i)}>{i.title}</a><TimeAgo iso={i.published} /></li>)}
        </ol></section>
      ) : null}
      {counts.size ? (
        <section className="widget"><h3>{t("sectionsW")}</h3><div className="chips">
          {[...counts].sort((a, b) => b[1] - a[1]).map(([c, n]) => <A key={c} className={`chip ${cur === c ? "on" : ""}`} href={`/?cat=${c}`}>{t(c)}<span className="n">{n}</span></A>)}
        </div></section>
      ) : null}
      <MostRead />
      {lk ? <LankaToday /> : null}
      <FollowWidget />
    </>
  );
}

export function FollowWidget() {
  const { t } = useSite();
  return <section className="widget newsletter"><h3>{t("follow")}</h3><p>{t("followText")}</p><SocialLinks /></section>;
}

export function RelatedWidget({ items }: { items: ArticleItem[] }) {
  const { t } = useSite();
  if (!items.length) return null;
  return <section className="widget"><h3>{t("related")}</h3><div className="list" style={{ boxShadow: "none", padding: 0 }}>{items.map((i) => <ListItem key={i.id} item={i} />)}</div></section>;
}

/* ---------------------------------------------------------------- Kavora TV band */

export function TvBand() {
  const { t, vpool, videos, settings, open } = useSite();
  const v = vpool().slice(0, 5);
  const yt = settings.social.youtube;
  if (!v.length && !yt) return null;
  const head = (
    <div className="tv-head">
      <div><span className="tv-logo"><span className="rec" />{t("tv")}</span><p>{t("tvLive")}</p></div>
      {yt ? <a className="tv-btn" href={yt} target="_blank" rel="noopener"><Icon.youtube /><b>{t("subscribe")}</b></a> : null}
    </div>
  );
  if (!v.length) {
    return (
      <section className="tv-band"><div className="wrap">{head}
        <a className="tv-promo" href={yt} target="_blank" rel="noopener">
          <span className="tp-img"><Img src="/assets/img/brand/youtube/kavora-youtube-banner-2560x1440.jpg" alt="Kavora News YouTube" /></span>
          <span className="tp-body"><span className="tp-play"><Icon.play /></span><b>@kavoranewstv</b><span className="tp-txt">{t("tvText")}</span><span className="tp-cta">YouTube <Icon.arrow /></span></span>
        </a>
      </div></section>
    );
  }
  const [big, ...rest] = v;
  return (
    <section className="tv-band"><div className="wrap">{head}
      <div className="tv-grid">
        <button className="tv-main vplay" onClick={() => open({ kind: "video", id: big.youtube_id, title: big.title })}>
          <span className="thumb"><Img src={big.thumbnail || ytThumb(big.youtube_id)} /></span><span className="tp-play"><Icon.play /></span><b>{big.title}</b>
        </button>
        <div className="tv-list">
          {rest.map((x) => (
            <button key={x.youtube_id} className="tv-item vplay" onClick={() => open({ kind: "video", id: x.youtube_id, title: x.title })}>
              <span className="thumb"><Img src={x.thumbnail || ytThumb(x.youtube_id)} /><span className="mini-play"><Icon.play /></span></span><b>{x.title}</b>
            </button>
          ))}
          {videos.length > 5 ? <A className="tv-more" href="/?cat=videos">{t("watchAll")}</A> : null}
        </div>
      </div>
    </div></section>
  );
}

export function AppBand() {
  const { t, canInstall, install } = useSite();
  return (
    <section className="app-band">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/assets/img/apple-touch-icon.png" alt="" width={64} height={64} />
      <div><b>{t("appTitle")}</b><p>{t("appText")}</p></div>
      <div className="ab-act">{canInstall ? <button className="btn" onClick={install}>{t("installBtn")}</button> : null}<SocialLinks /></div>
    </section>
  );
}
