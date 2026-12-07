/** Row shapes of the Kavora Supabase tables as Studio uses them. */

export type Role = "admin" | "editor" | "writer";
export type Lang = "si" | "en";
export type ArticleStatus = "draft" | "published";
export type ToastType = "" | "ok" | "bad";

export interface Me {
  id: string;
  email: string;
  role: Role;
  display_name: string | null;
}

export interface YoutubeSettings {
  channel?: string;
  channel_id?: string;
  default_lang?: Lang;
  auto_sync?: boolean;
  google_client_id?: string;
}

export interface Settings {
  youtube?: YoutubeSettings;
  social?: Record<string, string>;
  site?: { email?: string; [k: string]: unknown };
  comments?: { enabled?: boolean; moderation?: "manual" | "auto" };
  youtube_last_sync?: { at: string; found?: number; added?: number };
  [k: string]: unknown;
}

export interface Article {
  id: string;
  slug: string;
  title: string;
  summary: string | null;
  body: string | null;
  lang: Lang;
  category: string;
  image_url: string | null;
  image_caption: string | null;
  youtube_id: string | null;
  author_name: string | null;
  author_id?: string | null;
  status: ArticleStatus;
  featured: boolean;
  breaking: boolean;
  published_at: string | null;
  views?: number;
  created_at?: string;
  updated_at?: string;
}

export type ArticleDraft = Omit<Article, "id" | "views" | "created_at" | "updated_at" | "author_id">;

export interface VideoRow {
  id: string;
  youtube_id: string;
  title: string;
  description: string | null;
  thumbnail: string | null;
  lang: Lang;
  category: string | null;
  source: "channel" | "manual" | "upload";
  featured: boolean;
  visible: boolean;
  published_at: string;
}

export interface CommentRow {
  id: string;
  article_slug: string;
  parent_id: string | null;
  name: string;
  body: string;
  status: "pending" | "approved" | "spam";
  is_staff: boolean;
  author_id: string | null;
  created_at: string;
}

export interface StudioStats {
  ok: true;
  published: number;
  drafts: number;
  scheduled: number;
  videos: number;
  views: number;
  top: { slug: string; title: string; views: number }[];
}

export interface BuildRun {
  status: string;
  conclusion: string | null;
  created_at: string;
  url: string;
}

export interface TeamUser {
  id: string;
  email: string;
  role: Role;
  display_name: string | null;
}

/** Result envelope of the `studio` edge function. */
export type FnResult<T = Record<string, unknown>> = ({ ok: true } & T) | { ok: false; error: string };
