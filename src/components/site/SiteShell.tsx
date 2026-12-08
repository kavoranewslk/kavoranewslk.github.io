"use client";

import type { CSSProperties, ReactNode } from "react";
import type { SiteData } from "@/lib/types";
import { Footer } from "./Footer";
import { Header, type PageKind } from "./Header";
import { AppShell } from "./AppShell";
import { Overlays } from "./Overlays";
import { SiteProvider } from "./SiteProvider";

/** Header + footer + floating UI around every public page. */
export function SiteShell({ data, page, articleCat, children }: { data: SiteData; page: PageKind; articleCat?: string; children: ReactNode }) {
  const style = articleCat ? ({ "--c": `var(--c-${articleCat}, var(--brand))` } as CSSProperties) : undefined;
  return (
    <SiteProvider data={data} watchUpdates={page === "home"}>
      <div id="kn-header" className="kn-chrome"><Header page={page} articleCat={articleCat} /></div>
      <main id="main" style={style}>{children}</main>
      <div id="kn-footer" className="kn-chrome"><Footer /></div>
      <Overlays />
      <AppShell page={page} />
    </SiteProvider>
  );
}
