import type { Metadata } from "next";
import type { ReactNode } from "react";
import { Document } from "@/components/site/Document";
import { baseMetadata, siteViewport } from "@/lib/metadata";

export const metadata: Metadata = baseMetadata;
export const viewport = siteViewport;

export default function SiteLayout({ children }: { children: ReactNode }) {
  return <Document lang="si">{children}</Document>;
}
