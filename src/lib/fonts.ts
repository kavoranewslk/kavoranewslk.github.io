import { Inter, Noto_Sans_Sinhala, Noto_Serif_Sinhala } from "next/font/google";

/** Self-hosted at build time by next/font — no request to Google from the reader's browser. */
export const inter = Inter({ subsets: ["latin"], weight: ["400", "600", "700", "800"], variable: "--kf-inter", display: "swap" });
export const notoSans = Noto_Sans_Sinhala({ subsets: ["sinhala"], weight: ["400", "500", "600", "700"], variable: "--kf-si", display: "swap" });
export const notoSerif = Noto_Serif_Sinhala({ subsets: ["sinhala"], weight: ["600", "700", "800"], variable: "--kf-serif", display: "swap" });

export const fontVars = `${inter.variable} ${notoSans.variable} ${notoSerif.variable}`;
