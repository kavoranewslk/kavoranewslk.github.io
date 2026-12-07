"use client";

import type { AnchorHTMLAttributes, CSSProperties, MouseEvent, ReactNode } from "react";
import { Icon, SOCIAL_KEYS } from "@/components/icons";
import { fullDate, imgSrc, timeAgo, ytThumb } from "@/lib/format";
import type { ArticleItem, VideoItem } from "@/lib/types";
import { useSite } from "./SiteProvider";

/* ---------------------------------------------------------------- links */

/**
 * Internal link. Home-route links (/?cat=…, /?q=…) are handled client-side when we
 * are already on the home page; everything else is a normal page load (static HTML).
 */
export function A({ href, onClick, children, ...rest }: AnchorHTMLAttributes<HTMLAnchorElement> & { href: string }) {
  const { navigate } = useSite();
  const handle = (e: MouseEvent<HTMLAnchorElement>) => {
    onClick?.(e);
    if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0 || rest.target) return;
    if ((href === "/" || href.startsWith("/?")) && location.pathname === "/") {
      e.preventDefault();
      navigate(href);
    }
  };
  return <a href={href} onClick={handle} {...rest}>{children}</a>;
}

export const articleHref = (i: ArticleItem) => `/${i.url}`;
export const catStyle = (cat: string) => ({ "--c": `var(--c-${cat}, var(--brand))` }) as CSSProperties;

/* ---------------------------------------------------------------- time */

/** Relative time once mounted; a stable absolute date during prerender (no hydration mismatch). */
export function TimeAgo({ iso }: { iso: string }) {
  const { lang, now } = useSite();
  return (
    <time dateTime={iso} title={now ? fullDate(lang, iso, { time: true }) : undefined} suppressHydrationWarning>
      {now ? timeAgo(lang, iso, now) : fullDate(lang, iso, {})}
    </time>
  );
}

/* ---------------------------------------------------------------- media */

/** Image with a branded placeholder underneath (shown if the image is missing/broken). */
export function Thumb({ item }: { item: Pick<ArticleItem, "category" | "image" | "youtube_id"> }) {
  return (
    <>
      <div className={`ph ph-${item.category}`}>KAVORA</div>
      {item.youtube_id ? <span className="play-badge" aria-hidden="true"><Icon.play /></span> : null}
      {item.image ? <Img src={imgSrc(item.image)} /> : null}
    </>
  );
}

export function Img({ src, alt = "", className }: { src: string; alt?: string; className?: string }) {
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={src} alt={alt} className={className} loading="lazy" decoding="async" onError={(e) => e.currentTarget.remove()} />;
}

/* ---------------------------------------------------------------- bits */

export function Meta({ item, author = true }: { item: ArticleItem; author?: boolean }) {
  const { t } = useSite();
  return (
    <div className="meta">
      {author ? <><span className="src">{item.author}</span><span className="sep" /></> : null}
      <TimeAgo iso={item.published} />
      {item.read_min ? <><span className="sep" /><span>{t("minRead", item.read_min)}</span></> : null}
    </div>
  );
}

export function Kicker({ item }: { item: ArticleItem }) {
  const { t } = useSite();
  return <span className="kicker">{item.breaking ? <em>{t("breaking")}</em> : null}{t(item.category)}</span>;
}

export function SectionHead({ title, more }: { title: string; more?: string }) {
  const { t } = useSite();
  return (
    <div className="section-head">
      <h2><span className="ic" />{title}</h2>
      {more ? <A className="more" href={more}>{t("more")}</A> : null}
    </div>
  );
}

export function SocialLinks() {
  const { settings } = useSite();
  return (
    <div className="social">
      {SOCIAL_KEYS.filter((k) => settings.social[k]).map((k) => {
        const I = Icon[k];
        return <a key={k} href={settings.social[k]} target="_blank" rel="noopener" aria-label={k}><I /></a>;
      })}
      <a href="/feed.xml" aria-label="RSS"><Icon.rss /></a>
      {settings.email ? <a href={`mailto:${settings.email}`} aria-label="Email"><Icon.mail /></a> : null}
    </div>
  );
}

export function Empty({ icon, title, children }: { icon: string; title: string; children?: ReactNode }) {
  return <div className="empty"><b>{icon}</b><strong>{title}</strong>{children ? <><br />{children}</> : null}</div>;
}

/* ---------------------------------------------------------------- cards */

export function Card({ item, cls = "", kicker = true, summary = true }: { item: ArticleItem; cls?: string; kicker?: boolean; summary?: boolean }) {
  return (
    <article className={`card ${cls}`} style={catStyle(item.category)}>
      <div className="thumb"><Thumb item={item} /></div>
      <div className="card-body">
        {kicker ? <Kicker item={item} /> : null}
        <h3><a className="stretched" href={articleHref(item)}>{item.title}</a></h3>
        {summary && item.summary ? <p>{item.summary}</p> : null}
        <Meta item={item} />
      </div>
    </article>
  );
}

export function HeroCard({ item }: { item: ArticleItem }) {
  const { t } = useSite();
  return (
    <article className="card hero-main" style={catStyle(item.category)}>
      <div className="thumb"><Thumb item={item} /></div>
      <div className="overlay" />
      <span className="badge">{t(item.category)}</span>
      <div className="card-body">
        <h3><a className="stretched" href={articleHref(item)}>{item.title}</a></h3>
        {item.summary ? <p>{item.summary}</p> : null}
        <Meta item={item} />
      </div>
    </article>
  );
}

export function ListItem({ item }: { item: ArticleItem }) {
  return (
    <div className="list-item" style={catStyle(item.category)}>
      <div className="lt"><Thumb item={item} /></div>
      <div><h4><a className="stretched" href={articleHref(item)}>{item.title}</a></h4><Meta item={item} author={false} /></div>
    </div>
  );
}

export function VideoCard({ v }: { v: VideoItem }) {
  const { open, now, lang } = useSite();
  return (
    <article className="card vcard">
      <div className="thumb">
        <div className="ph ph-local">KAVORA</div>
        <Img src={v.thumbnail || ytThumb(v.youtube_id)} />
        <span className="play-badge big" aria-hidden="true"><Icon.play /></span>
      </div>
      <div className="card-body">
        <h3><button className="stretched vplay" onClick={() => open({ kind: "video", id: v.youtube_id, title: v.title })}>{v.title}</button></h3>
        <div className="meta"><span className="src">YouTube</span><span className="sep" />
          <time dateTime={v.published_at} suppressHydrationWarning>{now ? timeAgo(lang, v.published_at, now) : fullDate(lang, v.published_at, {})}</time>
        </div>
      </div>
    </article>
  );
}

export const gridCls = (n: number) => ["", "one", "two", ""][n] || "";

export function Skeleton({ h }: { h: number }) {
  return <div className="sk" style={{ height: h }} />;
}
