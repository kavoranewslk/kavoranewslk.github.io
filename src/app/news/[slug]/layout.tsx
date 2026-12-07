import type { Metadata } from "next";
import type { ReactNode } from "react";
import { Document } from "@/components/site/Document";
import { getArticle } from "@/lib/content.server";
import { baseMetadata, siteViewport } from "@/lib/metadata";

export const metadata: Metadata = baseMetadata;
export const viewport = siteViewport;

/** Root layout for article pages — sets <html lang> to the story's language. */
export default async function ArticleLayout({ children, params }: { children: ReactNode; params: Promise<{ slug: string }> }) {
  const a = await getArticle((await params).slug);
  return <Document lang={a?.lang || "si"}>{children}</Document>;
}
