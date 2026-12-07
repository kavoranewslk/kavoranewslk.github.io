/** Kavora News — global configuration shared by the website, Studio and the build. */

export const SITE = {
  name: "Kavora News",
  url: "https://kavoranewslk.github.io",
  email: "kavoranewslkofficial@gmail.com",
  youtubeHandle: "@kavoranewstv",
  youtubeChannelId: "UCY3ryRcnur5o3bZSLpEIcsQ",
  themeColor: "#0b1f3a",
  themeColorDark: "#0d1016",
} as const;

/** Supabase (Kavora Studio backend). The publishable key is public by design — Row Level Security protects data. */
export const SUPABASE = {
  url: "https://vsxrvnhqafnvxsxaovuv.supabase.co",
  key: "sb_publishable_Xl4zTylcAV3Yn-f-4CPRQg_wAluAiu7",
  bucket: "media",
} as const;

export const API_BASE = `${SUPABASE.url}/functions/v1/api`;

/** Categories shown in the website menu (even when empty). */
export const MENU_CATS = ["local", "world", "business", "sports", "tech"] as const;

/** All categories with bilingual labels. */
export const CATEGORIES = {
  local: { en: "Local", si: "දේශීය" },
  world: { en: "World", si: "ලෝක" },
  business: { en: "Business", si: "ව්‍යාපාර" },
  sports: { en: "Sports", si: "ක්‍රීඩා" },
  tech: { en: "Tech", si: "තාක්ෂණ" },
  entertainment: { en: "Entertainment", si: "විනෝදාස්වාද" },
  health: { en: "Health", si: "සෞඛ්‍ය" },
  politics: { en: "Politics", si: "දේශපාලන" },
} as const;

export type CategoryKey = keyof typeof CATEGORIES;
export const CATEGORY_KEYS = Object.keys(CATEGORIES) as CategoryKey[];

export const BRAND = { red: "#C8102E", navy: "#0B1F3A", gold: "#F2B705", darkRed: "#8E0B20" } as const;

export const DEFAULT_SOCIAL = {
  facebook: "",
  youtube: "https://www.youtube.com/@kavoranewstv",
  whatsapp: "",
  tiktok: "",
  x: "",
  telegram: "",
};

export const LOGO = {
  light: "/assets/img/brand/kavora-logo-horizontal.svg",
  dark: "/assets/img/brand/kavora-logo-horizontal-dark.svg",
  icon: "/assets/img/brand/kavora-icon.svg",
  ratio: 671 / 110,
} as const;
