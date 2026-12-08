import type { Lang } from "./types";

type Fn = (...a: (string | number)[]) => string;

const si = {
  tagline: "ශ්‍රී ලංකාවේ නවතම පුවත් එකම තැනකින්",
  home: "මුල් පිටුව", local: "දේශීය", world: "ලෝක", business: "ව්‍යාපාර", sports: "ක්‍රීඩා", tech: "තාක්ෂණ",
  entertainment: "විනෝදාස්වාද", health: "සෞඛ්‍ය", politics: "දේශපාලන",
  breaking: "නවතම", latest: "නවතම පුවත්", more: "තවත් →", loadMore: "තවත් පුවත් පෙන්වන්න",
  search: "පුවත් සොයන්න…", sectionsW: "අංශ", allNews: "සියලු පුවත්", popular: "අද විශේෂ",
  results: "සෙවුම් ප්‍රතිඵල", noResults: "කිසිදු පුවතක් හමු නොවීය", tryOther: "වෙනත් වචනයක් භාවිතා කර බලන්න.",
  noneYet: "මෙම අංශයේ තවම පුවත් නැත", noneLang: "සිංහල පුවත් ඉක්මනින්ම බලාපොරොත්තු වන්න!", seeOther: "English පුවත් බලන්න →",
  follow: "අප හා එක්වන්න", followText: "නවතම පුවත් ඔබේ දුරකථනයටම ලබා ගැනීමට අපව follow කරන්න.",
  about: "අප ගැන", contact: "සම්බන්ධ වන්න", privacy: "රහස්‍යතා ප්‍රතිපත්තිය", sections: "අංශ", info: "තොරතුරු",
  footAbout: "Kavora News යනු ශ්‍රී ලංකාවේ පාඨකයින් වෙනුවෙන් නිවැරදි, ස්වාධීන පුවත් සහ විශේෂාංග සිංහලෙන් සහ ඉංග්‍රීසියෙන් ඉදිරිපත් කරන පුවත් වෙබ් අඩවියකි.",
  sendNews: "ඔබ ළඟ පුවතක් තිබේද? අපට එවන්න", rights: "සියලු හිමිකම් ඇවිරිණි.",
  minRead: ((n) => `මිනිත්තු ${n} කියවීම`) as Fn, newStories: "↻ නව පුවත් ඇත",
  now: "මේ දැන්", m: ((n) => `මිනිත්තු ${n}කට පෙර`) as Fn, h: ((n) => `පැය ${n}කට පෙර`) as Fn, d: ((n) => `දින ${n}කට පෙර`) as Fn,
  copied: "Link එක copy කළා ✓", related: "තවත් කියවන්න", rss: "RSS",
  count: ((n) => `පුවත් ${n}ක්`) as Fn, toTop: "ඉහළට", lightMode: "Light mode", darkMode: "Dark mode",
  offline: "අන්තර්ජාල සම්බන්ධතාවය නැත — පසුව නැවත උත්සාහ කරන්න.", by: "ලියූවේ",
  videos: "වීඩියෝ", videoNews: "වීඩියෝ පුවත්", watch: "නරඹන්න", noVideos: "තවම වීඩියෝ නැත",
  ytSub: "YouTube චැනලයට Subscribe වන්න", close: "වසන්න", notFound: "මෙම පුවත හමු නොවීය", views: ((n) => `${n} වරක් කියවා ඇත`) as Fn,
  mostRead: "වැඩියෙන්ම කියවූ", lkToday: "ශ්‍රී ලංකාව අද", weather: "කාලගුණය", rates: "විනිමය අනුපාත", ratesNote: "රු. — දළ වශයෙන්",
  comments: "අදහස්", commentsN: ((n) => `අදහස් ${n}`) as Fn, beFirst: "පළමු අදහස ඔබ ලියන්න!", yourName: "ඔබගේ නම", yourComment: "ඔබගේ අදහස ලියන්න…",
  post: "පළ කරන්න", reply: "පිළිතුරු", cancel: "අවලංගු", sending: "යවමින්…", pendingMsg: "ස්තුතියි! ඔබගේ අදහස පරීක්ෂා කිරීමෙන් පසු පළ වේ.", postedMsg: "ඔබගේ අදහස පළ විය ✓",
  commentRules: "කරුණාකර ගෞරවාන්විතව ලියන්න. අපහාස, වෛරී ප්‍රකාශ සහ spam ඉවත් කෙරේ.", commentsClosed: "මෙම පුවතට අදහස් වසා ඇත.", team: "Kavora කණ්ඩායම",
  listen: "අසන්න", stop: "නවත්වන්න", textSize: "අකුරු ප්‍රමාණය", install: "Kavora News app එක install කරන්න", installBtn: "Install", notNow: "පසුව",
  terms: "භාවිත කොන්දේසි", corrections: "නිවැරදි කිරීම්",
  menu: "මෙනුව", searchBtn: "සොයන්න", topStories: "ප්‍රධාන පුවත්", tv: "Kavora TV", tvLive: "වීඩියෝ පුවත් · විශේෂ වාර්තා",
  tvText: "ශ්‍රී ලංකාවේ නවතම වීඩියෝ පුවත්, විශේෂ වාර්තා සහ සම්මුඛ සාකච්ඡා — අපගේ YouTube චැනලයෙන්.", subscribe: "Subscribe කරන්න", watchAll: "සියලු වීඩියෝ →",
  appTitle: "Kavora News ඔබේ දුරකථනයට", appText: "Install කරන්න — app store අවශ්‍ය නැත. නවතම පුවත් එක tap එකකින්.", typeToSearch: "පුවතක්, මාතෘකාවක් හෝ නමක් ටයිප් කරන්න…", seeAll: "සියලු ප්‍රතිඵල →",
  pages: "පිටු", followUs: "අපව follow කරන්න", appearance: "පෙනුම", language: "භාෂාව", endOfStory: "පුවතේ අවසානය",
  share: "බෙදාගන්න", print: "මුද්‍රණය", skip: "අන්තර්ගතයට යන්න", loading: "පූරණය වෙමින්…",
  saved: "සුරැකි", savedTitle: "සුරැකි පුවත්", save: "සුරකින්න", savedOk: "පුවත සුරැකුවා ✓", unsavedOk: "සුරැකි ලැයිස්තුවෙන් ඉවත් කළා",
  settings: "සැකසුම්", appMenu: "App එක", getApp: "App එක ලබාගන්න", shareVia: "බෙදාගන්න", copyLink: "Link copy", moreOpts: "තවත්",
};

const en: typeof si = {
  tagline: "Sri Lanka's latest news, all in one place",
  home: "Home", local: "Local", world: "World", business: "Business", sports: "Sports", tech: "Tech",
  entertainment: "Entertainment", health: "Health", politics: "Politics",
  breaking: "Latest", latest: "Latest News", more: "More →", loadMore: "Load more stories",
  search: "Search news…", sectionsW: "Sections", allNews: "All Stories", popular: "Editor's Pick",
  results: "Search results", noResults: "No stories found", tryOther: "Try a different keyword.",
  noneYet: "No stories in this section yet", noneLang: "English stories are coming soon!", seeOther: "Read Sinhala news →",
  follow: "Follow us", followText: "Follow Kavora News to get the latest headlines on your phone.",
  about: "About", contact: "Contact", privacy: "Privacy Policy", sections: "Sections", info: "Info",
  footAbout: "Kavora News is an independent Sri Lankan news website bringing you accurate news and features in Sinhala and English.",
  sendNews: "Got a story? Send it to us", rights: "All rights reserved.",
  minRead: (n) => `${n} min read`, newStories: "↻ New stories",
  now: "just now", m: (n) => `${n} min ago`, h: (n) => `${n}h ago`, d: (n) => `${n}d ago`,
  copied: "Link copied ✓", related: "Read next", rss: "RSS",
  count: (n) => `${n} stories`, toTop: "Back to top", lightMode: "Light mode", darkMode: "Dark mode",
  offline: "You're offline — please try again later.", by: "By",
  videos: "Videos", videoNews: "Video News", watch: "Watch", noVideos: "No videos yet",
  ytSub: "Subscribe on YouTube", close: "Close", notFound: "Story not found", views: (n) => `${n} reads`,
  mostRead: "Most read", lkToday: "Sri Lanka today", weather: "Weather", rates: "Exchange rates", ratesNote: "LKR — indicative",
  comments: "Comments", commentsN: (n) => `${n} comments`, beFirst: "Be the first to comment!", yourName: "Your name", yourComment: "Write your comment…",
  post: "Post", reply: "Reply", cancel: "Cancel", sending: "Sending…", pendingMsg: "Thanks! Your comment will appear after review.", postedMsg: "Your comment is live ✓",
  commentRules: "Please be respectful. Abuse, hate speech and spam are removed.", commentsClosed: "Comments are closed for this story.", team: "Kavora team",
  listen: "Listen", stop: "Stop", textSize: "Text size", install: "Install the Kavora News app", installBtn: "Install", notNow: "Not now",
  terms: "Terms of use", corrections: "Corrections",
  menu: "Menu", searchBtn: "Search", topStories: "Top stories", tv: "Kavora TV", tvLive: "Video news · Special reports",
  tvText: "Sri Lanka's latest video news, special reports and interviews — on our YouTube channel.", subscribe: "Subscribe", watchAll: "All videos →",
  appTitle: "Kavora News on your phone", appText: "Install it — no app store needed. The latest news in one tap.", typeToSearch: "Type a story, topic or name…", seeAll: "See all results →",
  pages: "Pages", followUs: "Follow us", appearance: "Appearance", language: "Language", endOfStory: "End of story",
  share: "Share", print: "Print", skip: "Skip to content", loading: "Loading…",
  saved: "Saved", savedTitle: "Saved stories", save: "Save", savedOk: "Story saved ✓", unsavedOk: "Removed from saved",
  settings: "Settings", appMenu: "App", getApp: "Get the app", shareVia: "Share via", copyLink: "Copy link", moreOpts: "More",
};

export const DICT = { si, en } as const;
export type TKey = keyof typeof si;

export const CITY_NAMES: Record<Lang, Record<string, string>> = {
  si: { colombo: "කොළඹ", kandy: "මහනුවර", galle: "ගාල්ල", jaffna: "යාපනය" },
  en: { colombo: "Colombo", kandy: "Kandy", galle: "Galle", jaffna: "Jaffna" },
};

/** Translate a key (or a category slug) — unknown keys are returned as-is. */
export function translate(lang: Lang, key: string, ...args: (string | number)[]): string {
  const v = (DICT[lang] as Record<string, unknown>)[key];
  if (typeof v === "function") return (v as Fn)(...args);
  return typeof v === "string" ? v : key;
}

export type Translator = (key: TKey | string, ...args: (string | number)[]) => string;
export const makeT = (lang: Lang): Translator => (key, ...args) => translate(lang, key, ...args);
