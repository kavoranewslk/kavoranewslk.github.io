/** Inline SVG icons (no icon font, no network). */
import type { SVGProps } from "react";

type P = SVGProps<SVGSVGElement>;
const stroke = (w = 2) => ({ fill: "none", stroke: "currentColor", strokeWidth: w, strokeLinecap: "round" as const, strokeLinejoin: "round" as const });

export const Icon = {
  search: (p: P) => <svg viewBox="0 0 24 24" {...stroke(2.4)} {...p}><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" /></svg>,
  sun: (p: P) => <svg viewBox="0 0 24 24" {...stroke()} {...p}><circle cx="12" cy="12" r="4.5" /><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" /></svg>,
  moon: (p: P) => <svg viewBox="0 0 24 24" fill="currentColor" {...p}><path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8Z" /></svg>,
  up: (p: P) => <svg viewBox="0 0 24 24" {...stroke(2.5)} {...p}><path d="m6 15 6-6 6 6" /></svg>,
  facebook: (p: P) => <svg viewBox="0 0 24 24" fill="currentColor" {...p}><path d="M13.5 22v-8.2h2.8l.4-3.2h-3.2V8.5c0-.9.3-1.6 1.6-1.6h1.7V4.1c-.3 0-1.3-.1-2.5-.1-2.5 0-4.2 1.5-4.2 4.3v2.4H7.3v3.2h2.8V22h3.4Z" /></svg>,
  youtube: (p: P) => <svg viewBox="0 0 24 24" fill="currentColor" {...p}><path d="M23 7.2a3 3 0 0 0-2.1-2.1C19 4.6 12 4.6 12 4.6s-7 0-8.9.5A3 3 0 0 0 1 7.2 31 31 0 0 0 .5 12a31 31 0 0 0 .5 4.8 3 3 0 0 0 2.1 2.1c1.9.5 8.9.5 8.9.5s7 0 8.9-.5a3 3 0 0 0 2.1-2.1c.4-1.6.5-4.8.5-4.8s0-3.2-.5-4.8ZM9.7 15V9l5.8 3-5.8 3Z" /></svg>,
  whatsapp: (p: P) => <svg viewBox="0 0 24 24" fill="currentColor" {...p}><path d="M17.5 14.4c-.3-.1-1.8-.9-2-1-.3-.1-.5-.1-.7.1l-.9 1.2c-.2.2-.3.2-.6.1a8 8 0 0 1-4-3.5c-.3-.5.3-.5.9-1.6.1-.2 0-.4 0-.5l-.9-2.2c-.2-.6-.5-.5-.7-.5h-.6c-.2 0-.5.1-.8.4-.3.3-1 1-1 2.5s1.1 2.9 1.2 3.1c.1.2 2.1 3.3 5.2 4.6 1.9.8 2.7.9 3.7.7.6-.1 1.8-.7 2-1.4.3-.7.3-1.3.2-1.4l-.8-.6ZM12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2Zm0 18.2c-1.5 0-3-.4-4.2-1.2l-.3-.2-3 .8.8-2.9-.2-.3A8.2 8.2 0 1 1 12 20.2Z" /></svg>,
  tiktok: (p: P) => <svg viewBox="0 0 24 24" fill="currentColor" {...p}><path d="M16.6 5.8A4.3 4.3 0 0 1 15.5 3h-3.1v12.4a2.6 2.6 0 1 1-1.8-2.5V9.7a5.7 5.7 0 1 0 4.9 5.7V9a7.4 7.4 0 0 0 4.3 1.4V7.3s-1.9.1-3.2-1.5Z" /></svg>,
  x: (p: P) => <svg viewBox="0 0 24 24" fill="currentColor" {...p}><path d="M17.8 3h3.1l-6.8 7.7L22 21h-6.2l-4.9-6.4L5.3 21H2.2l7.2-8.3L1.8 3h6.4l4.4 5.8L17.8 3Zm-1.1 16.2h1.7L7.4 4.7H5.6l11.1 14.5Z" /></svg>,
  telegram: (p: P) => <svg viewBox="0 0 24 24" fill="currentColor" {...p}><path d="M21.9 4.3 18.7 19.5c-.2 1-.9 1.3-1.7.8l-4.8-3.5-2.3 2.2c-.3.3-.5.5-1 .5l.3-4.9 9-8.1c.4-.3-.1-.5-.6-.2L6.5 13.3l-4.8-1.5c-1-.3-1-1 .2-1.5l18.8-7.2c.9-.3 1.6.2 1.2 1.2Z" /></svg>,
  rss: (p: P) => <svg viewBox="0 0 24 24" fill="currentColor" {...p}><circle cx="5" cy="19" r="2.2" /><path d="M3 10.5v3a7.5 7.5 0 0 1 7.5 7.5h3A10.5 10.5 0 0 0 3 10.5Zm0-6v3A13.5 13.5 0 0 1 16.5 21h3A16.5 16.5 0 0 0 3 4.5Z" /></svg>,
  play: (p: P) => <svg viewBox="0 0 24 24" fill="currentColor" {...p}><path d="M8 5.5v13a1 1 0 0 0 1.5.9l10.3-6.5a1 1 0 0 0 0-1.8L9.5 4.6A1 1 0 0 0 8 5.5Z" /></svg>,
  mail: (p: P) => <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} {...p}><rect x="3" y="5" width="18" height="14" rx="2" /><path d="m3 7 9 6 9-6" /></svg>,
  menu: (p: P) => <svg viewBox="0 0 24 24" {...stroke(2.2)} {...p}><path d="M4 6h16M4 12h16M4 18h10" /></svg>,
  close: (p: P) => <svg viewBox="0 0 24 24" {...stroke(2.2)} {...p}><path d="M6 6l12 12M18 6 6 18" /></svg>,
  arrow: (p: P) => <svg viewBox="0 0 24 24" {...stroke(2.2)} {...p}><path d="M5 12h14M13 6l6 6-6 6" /></svg>,
  link: (p: P) => <svg viewBox="0 0 24 24" {...stroke(2.2)} {...p}><path d="M10 14a5 5 0 0 0 7 0l3-3a5 5 0 0 0-7-7l-1 1" /><path d="M14 10a5 5 0 0 0-7 0l-3 3a5 5 0 0 0 7 7l1-1" /></svg>,
  print: (p: P) => <svg viewBox="0 0 24 24" {...stroke(2)} {...p}><path d="M6 9V3h12v6M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2" /><rect x="6" y="14" width="12" height="7" rx="1" /></svg>,
  home: (p: P) => <svg viewBox="0 0 24 24" {...stroke(2)} {...p}><path d="M3.5 10.5 12 3.8l8.5 6.7V20a1 1 0 0 1-1 1h-4.8v-6.2H9.3V21H4.5a1 1 0 0 1-1-1v-9.5Z" /></svg>,
  homeFill: (p: P) => <svg viewBox="0 0 24 24" fill="currentColor" {...p}><path d="M11.4 3.3a1 1 0 0 1 1.2 0l8.5 6.7c.3.2.4.5.4.8V20a1.5 1.5 0 0 1-1.5 1.5h-4.6v-6.7H8.6v6.7H4A1.5 1.5 0 0 1 2.5 20v-9.2c0-.3.1-.6.4-.8l8.5-6.7Z" /></svg>,
  bookmark: (p: P) => <svg viewBox="0 0 24 24" {...stroke(2)} {...p}><path d="M6.5 3.5h11a1 1 0 0 1 1 1V21l-6.5-4.6L5.5 21V4.5a1 1 0 0 1 1-1Z" /></svg>,
  bookmarkFill: (p: P) => <svg viewBox="0 0 24 24" fill="currentColor" {...p}><path d="M6.5 2.8h11c1 0 1.8.8 1.8 1.7v16.4c0 .6-.7 1-1.2.6L12 17.3l-6.1 4.2c-.5.4-1.2 0-1.2-.6V4.5c0-1 .8-1.7 1.8-1.7Z" /></svg>,
  settings: (p: P) => <svg viewBox="0 0 24 24" {...stroke(2)} {...p}><circle cx="12" cy="12" r="3.2" /><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1Z" /></svg>,
  share: (p: P) => <svg viewBox="0 0 24 24" {...stroke(2)} {...p}><circle cx="18" cy="5.5" r="2.6" /><circle cx="6" cy="12" r="2.6" /><circle cx="18" cy="18.5" r="2.6" /><path d="m8.3 13.3 7.4 3.9M15.7 6.8l-7.4 3.9" /></svg>,
  bell: (p: P) => <svg viewBox="0 0 24 24" {...stroke(2)} {...p}><path d="M6 9a6 6 0 1 1 12 0c0 6.5 2.5 8 2.5 8h-17S6 15.5 6 9Z" /><path d="M10.2 20.5a2 2 0 0 0 3.6 0" /></svg>,
  widget: (p: P) => <svg viewBox="0 0 24 24" {...stroke(2)} {...p}><rect x="3.5" y="3.5" width="7" height="7" rx="1.8" /><rect x="13.5" y="3.5" width="7" height="7" rx="1.8" /><rect x="3.5" y="13.5" width="17" height="7" rx="1.8" /></svg>,
  download: (p: P) => <svg viewBox="0 0 24 24" {...stroke(2.2)} {...p}><path d="M12 3.5v11.5M7 10.5l5 5 5-5M4.5 20h15" /></svg>,
  check: (p: P) => <svg viewBox="0 0 24 24" {...stroke(2.6)} {...p}><path d="m5 12.5 4.5 4.5L19 7.5" /></svg>,
  refresh: (p: P) => <svg viewBox="0 0 24 24" {...stroke(2.2)} {...p}><path d="M20 11a8 8 0 0 0-14.6-4.5M4 4v4h4M4 13a8 8 0 0 0 14.6 4.5M20 20v-4h-4" /></svg>,
  wifiOff: (p: P) => <svg viewBox="0 0 24 24" {...stroke(2)} {...p}><path d="M2 8.8a15 15 0 0 1 4.2-2.6M10 5.1a15 15 0 0 1 12 3.7M5 12.5a10 10 0 0 1 4-2.1M14.8 10.6A10 10 0 0 1 19 12.5M8.5 16a5 5 0 0 1 7 0M12 20h.01M3 3l18 18" /></svg>,
  text: (p: P) => <svg viewBox="0 0 24 24" {...stroke(2)} {...p}><path d="M4 19 9 5l5 14M5.8 14h6.4M15 19l3-8 3 8M15.9 16.6h4.2" /></svg>,
  globe: (p: P) => <svg viewBox="0 0 24 24" {...stroke(2)} {...p}><circle cx="12" cy="12" r="9" /><path d="M3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18" /></svg>,
  info: (p: P) => <svg viewBox="0 0 24 24" {...stroke(2)} {...p}><circle cx="12" cy="12" r="9" /><path d="M12 11v6M12 7.5h.01" /></svg>,
  chevron: (p: P) => <svg viewBox="0 0 24 24" {...stroke(2.4)} {...p}><path d="m9 5 7 7-7 7" /></svg>,
  palette: (p: P) => <svg viewBox="0 0 24 24" {...stroke(2)} {...p}><path d="M12 3a9 9 0 1 0 0 18c1.2 0 1.8-.8 1.8-1.7 0-1.3-1.1-1.6-1.1-2.7 0-.9.7-1.6 1.6-1.6H17a4 4 0 0 0 4-4C21 6.6 17 3 12 3Z" /><circle cx="7.5" cy="11" r="1.2" /><circle cx="10.5" cy="7.3" r="1.2" /><circle cx="15" cy="7.6" r="1.2" /></svg>,
  android: (p: P) => <svg viewBox="0 0 24 24" fill="currentColor" {...p}><path d="M17.6 9.5 19.4 6.4a.5.5 0 1 0-.9-.5l-1.8 3.1A11 11 0 0 0 12 8a11 11 0 0 0-4.7 1L5.5 5.9a.5.5 0 1 0-.9.5l1.8 3.1A9.9 9.9 0 0 0 1.5 17.5h21a9.9 9.9 0 0 0-4.9-8ZM7 14.6a1.1 1.1 0 1 1 0-2.2 1.1 1.1 0 0 1 0 2.2Zm10 0a1.1 1.1 0 1 1 0-2.2 1.1 1.1 0 0 1 0 2.2Z" /></svg>,
  windows: (p: P) => <svg viewBox="0 0 24 24" fill="currentColor" {...p}><path d="M2.5 4.9 10.3 3.8v7.6H2.5V4.9Zm8.8-1.2L21.5 2.3v9.1H11.3V3.7ZM2.5 12.5h7.8v7.6l-7.8-1.1v-6.5Zm8.8 0h10.2v9.2l-10.2-1.4v-7.8Z" /></svg>,
  linux: (p: P) => <svg viewBox="0 0 24 24" fill="currentColor" {...p}><path d="M12 2c-2.3 0-3.6 1.9-3.6 4.5 0 1.3.3 2.2-.4 3.6-.8 1.5-2.6 3.4-2.9 6-.2 1.6.5 2.6 1.4 3-.2.6-.1 1.4.7 1.8 1 .5 2.3-.2 3.3-.2.9 0 1.5.6 3 .6s2.1-.6 3-.6c1 0 2.3.7 3.3.2.8-.4.9-1.2.7-1.8.9-.4 1.6-1.4 1.4-3-.3-2.6-2.1-4.5-2.9-6-.7-1.4-.4-2.3-.4-3.6C15.6 3.9 14.3 2 12 2Zm-1.6 4.1c.5 0 .8.6.8 1.2 0 .3-.1.6-.2.8l-.6-.2c.1-.2.1-.4.1-.6 0-.3-.1-.5-.2-.5s-.3.2-.3.5v.2l-.5-.2v-.1c0-.6.4-1.1.9-1.1Zm3.2 0c.6 0 1 .5 1 1.2v.2l-.6.2v-.3c0-.3-.2-.6-.4-.6s-.4.3-.4.6v.3l-.5.2c-.1-.2-.1-.4-.1-.6 0-.7.4-1.2 1-1.2ZM12 8.4c.9 0 2.2.7 2.2 1.1 0 .3-1.3 1.1-2.2 1.1s-2.2-.8-2.2-1.1c0-.4 1.3-1.1 2.2-1.1Z" /></svg>,
  viber: (p: P) => <svg viewBox="0 0 24 24" fill="currentColor" {...p}><path d="M12 2C6.9 2 3.3 3.6 3 8.7c-.2 3.3.2 6.4 2.5 8.2v3.6c0 .5.6.7.9.3l2.3-2.6c1.1.2 2.2.2 3.3.2 5.1 0 8.7-1.6 9-6.7.1-1 .1-2 0-3C20.7 3.6 17.1 2 12 2Zm4.5 12.4c-.4.9-1.3 1.6-2.2 1.5-2.6-.4-5.8-3.4-6.6-6.1-.3-1 .5-2 1.3-2.4.4-.2.8 0 1 .3l.9 1.3c.3.4.2.9-.2 1.2l-.4.3c.4 1.3 1.6 2.6 3 3.1l.3-.4c.3-.4.9-.5 1.3-.2l1.3.9c.4.2.5.7.3 1Zm-1.6-6.9c-.2 0-.4-.2-.4-.4a2 2 0 0 0-2-2c-.2 0-.4-.2-.4-.4s.2-.4.4-.4a2.8 2.8 0 0 1 2.8 2.8c0 .2-.2.4-.4.4Zm1.9.4c-.2 0-.4-.2-.4-.4a3.9 3.9 0 0 0-3.9-3.9c-.2 0-.4-.2-.4-.4s.2-.4.4-.4a4.7 4.7 0 0 1 4.7 4.7c0 .2-.2.4-.4.4Z" /></svg>,
  messenger: (p: P) => <svg viewBox="0 0 24 24" fill="currentColor" {...p}><path d="M12 2C6.4 2 2 6.1 2 11.6c0 2.9 1.2 5.4 3.1 7.1V22l3.1-1.7c1.2.3 2.4.5 3.8.5 5.6 0 10-4.1 10-9.2S17.6 2 12 2Zm1 12.4-2.6-2.7-5 2.7 5.5-5.8 2.6 2.7 5-2.7-5.5 5.8Z" /></svg>,
};

export type IconName = keyof typeof Icon;
export const SOCIAL_KEYS = ["facebook", "youtube", "whatsapp", "tiktok", "x", "telegram"] as const;
