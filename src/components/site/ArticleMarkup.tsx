/**
 * Article layout — used by the static article pages (rendered at build time)
 * and by /read.html (rendered in the browser for brand-new stories).
 * No hooks here, so it works as a server or client component.
 */
import { Icon } from "@/components/icons";
import { fullDate, imgSrc, isYtId } from "@/lib/format";
import { translate } from "@/lib/i18n";
import type { Lang } from "@/lib/types";
import { ArticleSide, ArticleTools, Comments, CopyLink, EndOfStory, ReadNext, StoryActions } from "./ArticleIslands";

export interface ArticleViewData {
  slug: string;
  title: string;
  summary: string;
  lang: Lang;
  category: string;
  image: string;
  image_caption: string;
  youtube_id: string;
  author: string;
  published: string;
  read_min?: number;
  body_html: string;
  url: string;
}

export function ArticleMarkup({ a }: { a: ArticleViewData }) {
  const L = (k: string, ...x: (string | number)[]) => translate(a.lang, k, ...x);
  const cat = L(a.category);
  const enc = encodeURIComponent;
  const yt = isYtId(a.youtube_id) ? a.youtube_id : "";
  return (
    <div className="wrap"><div className="article-wrap">
      <article className="article">
        <nav className="crumbs"><a href="/">{L("home")}</a><span>›</span><a href={`/?cat=${a.category}`}>{cat}</a></nav>
        <a className="cat-tag" href={`/?cat=${a.category}`}>{cat}</a>
        <h1>{a.title}</h1>
        {a.summary ? <p className="lede">{a.summary}</p> : null}
        <div className="byline">
          <div className="who">
            <div className="av">{(a.author.trim() || "K")[0].toUpperCase()}</div>
            <div><b>{a.author}</b><span>
              <time dateTime={a.published}>{fullDate(a.lang, a.published, { time: true })}</time>
              {a.read_min ? <> · <span className="rm">{L("minRead", a.read_min)}</span></> : null}
            </span></div>
          </div>
          <div className="share">
            <a className="fb" target="_blank" rel="noopener" aria-label="Share on Facebook" href={`https://www.facebook.com/sharer/sharer.php?u=${enc(a.url)}`}><Icon.facebook /></a>
            <a className="wa" target="_blank" rel="noopener" aria-label="Share on WhatsApp" href={`https://wa.me/?text=${enc(a.title)}%20${enc(a.url)}`}><Icon.whatsapp /></a>
            <a className="x" target="_blank" rel="noopener" aria-label="Share on X" href={`https://twitter.com/intent/tweet?url=${enc(a.url)}&text=${enc(a.title)}`}><Icon.x /></a>
            <a className="tg" target="_blank" rel="noopener" aria-label="Share on Telegram" href={`https://t.me/share/url?url=${enc(a.url)}&text=${enc(a.title)}`}><Icon.telegram /></a>
            <CopyLink />
          </div>
        </div>
        <StoryActions a={{ slug: a.slug, title: a.title, summary: a.summary, image: a.image, category: a.category, lang: a.lang, published: a.published, author: a.author }} />
        <ArticleTools lang={a.lang} slug={a.slug} />
        {yt ? (
          <figure className="article-hero video-hero">
            <div className="yt-frame">
              <iframe src={`https://www.youtube-nocookie.com/embed/${yt}?rel=0`} title={a.title} loading="lazy"
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                referrerPolicy="strict-origin-when-cross-origin" allowFullScreen />
            </div>
            {a.image_caption ? <figcaption>{a.image_caption}</figcaption> : null}
          </figure>
        ) : a.image ? (
          <figure className="article-hero">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={imgSrc(a.image)} alt={a.title} fetchPriority="high" />
            {a.image_caption ? <figcaption>{a.image_caption}</figcaption> : null}
          </figure>
        ) : null}
        <div className="prose" dangerouslySetInnerHTML={{ __html: a.body_html }} />
        <EndOfStory lang={a.lang} />
        <div className="article-foot">
          <a className="btn ghost" href="/">← Kavora News</a>
          <a className="btn" href={`/?cat=${a.category}`}>{cat} →</a>
        </div>
        <Comments slug={a.slug} lang={a.lang} />
        <ReadNext slug={a.slug} lang={a.lang} cat={a.category} />
      </article>
      <ArticleSide slug={a.slug} lang={a.lang} cat={a.category} />
    </div></div>
  );
}
