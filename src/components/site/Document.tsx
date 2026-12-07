import type { ReactNode } from "react";
import { fontVars } from "@/lib/fonts";
import "@/styles/site.css";

/**
 * Runs before first paint: applies the saved theme and, when the reader's language
 * differs from the prerendered one (or the home URL has ?cat/?q), hides the parts
 * that will change until React has hydrated — no flash of the wrong content.
 */
const BOOT = `(function(){try{var d=document.documentElement,s=localStorage,t=s.getItem("kn-theme")||(matchMedia("(prefers-color-scheme: dark)").matches?"dark":"light");d.dataset.theme=t;if(t==="dark"){var m=document.querySelector('meta[name="theme-color"]');m&&m.setAttribute("content","#0d1016")}var p=new URLSearchParams(location.search),l=p.get("lang")||s.getItem("kn-lang")||"si",h=location.pathname==="/"||location.pathname==="/index.html";if(l==="en"||(h&&(p.get("cat")||p.get("q")))){d.classList.add("kn-wait");if(h)d.classList.add("kn-home");setTimeout(function(){d.classList.remove("kn-wait")},2500)}}catch(e){}})()`;

export function Document({ lang, children }: { lang: string; children: ReactNode }) {
  return (
    <html lang={lang} className={fontVars} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: BOOT }} />
      </head>
      <body>{children}</body>
    </html>
  );
}
