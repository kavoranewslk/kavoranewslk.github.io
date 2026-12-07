import type { DEFAULT_SOCIAL } from "./config";

export type Lang = "si" | "en";

/** Article as listed on cards (same shape as /data/articles.json items). */
export interface ArticleItem {
  id: string;
  slug: string;
  title: string;
  summary: string;
  lang: Lang;
  category: string;
  image: string;
  image_caption: string;
  author: string;
  featured: boolean;
  breaking: boolean;
  /** ISO date (UTC) */
  published: string;
  views: number;
  youtube_id: string;
  read_min: number;
  /** Site-relative URL without leading slash, e.g. "news/my-story.html" or "read.html?s=my-story" */
  url: string;
}

/** A fully rendered article (build time). */
export interface ArticleFull extends ArticleItem {
  body_html: string;
}

export interface VideoItem {
  youtube_id: string;
  title: string;
  description?: string | null;
  thumbnail?: string | null;
  lang: Lang;
  category?: string | null;
  featured?: boolean;
  published_at: string;
  source?: string;
}

export type SocialLinks = typeof DEFAULT_SOCIAL;

export interface CommentSettings {
  enabled?: boolean;
  moderation?: "manual" | "auto";
}

export interface PublicSettings {
  social: SocialLinks;
  email: string;
  comments: CommentSettings;
}

export interface PublicComment {
  id: string;
  name: string;
  body: string;
  created_at: string;
  parent_id: string | null;
  is_staff: boolean;
}

/** Initial data embedded into every static page at build time. */
export interface SiteData {
  articles: ArticleItem[];
  videos: VideoItem[];
  settings: PublicSettings;
  builtSlugs: string[];
  builtAt: string;
}
