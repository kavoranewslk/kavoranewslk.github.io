"use client";

import { useEffect, useState } from "react";
import { Icon } from "@/components/icons";
import { LOGO, MENU_CATS } from "@/lib/config";
import { useSite } from "./SiteProvider";
import { A, SocialLinks, TimeAgo, articleHref } from "./ui";

export function Footer() {
  const { t, pool, settings, videos, builtAt } = useSite();
  const latest = pool().slice(0, 4);
  const yt = settings.social.youtube;
  const year = new Date(builtAt).getUTCFullYear();
  return (
    <footer className="footer">
      <div className="ft-top"><div className="wrap">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <A className="foot-logo" href="/"><img className="logo-img" src={LOGO.dark} alt="Kavora News" width={336} height={55} /></A>
        <p className="ft-tag">{t("tagline")}</p>
        {yt ? <a className="tv-btn big" href={yt} target="_blank" rel="noopener"><span className="rec" /><Icon.youtube /><b>{t("subscribe")}</b></a> : null}
      </div></div>
      <div className="wrap">
        <div className="cols">
          <div><h4>Kavora News</h4><p>{t("footAbout")}</p><SocialLinks /></div>
          <div><h4>{t("sections")}</h4><ul>
            {MENU_CATS.map((c) => <li key={c}><A href={`/?cat=${c}`}>{t(c)}</A></li>)}
            <li><A href={videos.length ? "/?cat=videos" : yt || "#"}>{t("videos")}</A></li>
          </ul></div>
          <div><h4>{t("info")}</h4><ul>
            <li><a href="/about.html">{t("about")}</a></li>
            <li><a href="/contact.html">{t("contact")}</a></li>
            <li><a href="/terms.html#corrections">{t("corrections")}</a></li>
            <li><a href="/app.html">📲 {t("getApp")}</a></li>
            <li><a href="/saved.html">{t("savedTitle")}</a></li>
            <li><a href="/feed.xml">{t("rss")}</a></li>
            {settings.email ? <li><a href="/contact.html#tip">{t("sendNews")}</a></li> : null}
          </ul></div>
          <div><h4>{t("latest")}</h4><ul className="foot-latest">
            {latest.map((i) => <li key={i.id}><a href={articleHref(i)}>{i.title}</a><TimeAgo iso={i.published} /></li>)}
          </ul></div>
        </div>
        <div className="bottom">
          <span>© {year} Kavora News. {t("rights")}</span>
          <span className="legal"><a href="/privacy.html">{t("privacy")}</a><a href="/terms.html">{t("terms")}</a><a href="/contact.html">{t("contact")}</a></span>
        </div>
      </div>
      <ToTop />
    </footer>
  );
}

function ToTop() {
  const { t } = useSite();
  const [show, setShow] = useState(false);
  useEffect(() => {
    const on = () => setShow(scrollY > 700);
    addEventListener("scroll", on, { passive: true });
    return () => removeEventListener("scroll", on);
  }, []);
  return <button className={`to-top${show ? " show" : ""}`} aria-label={t("toTop")} onClick={() => scrollTo({ top: 0, behavior: "smooth" })}><Icon.up /></button>;
}
