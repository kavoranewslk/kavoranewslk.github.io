"use client";

import { useEffect, useMemo, useState, type ReactNode } from "react";
import { Icon } from "@/components/icons";
import { APP_REPO, DOWNLOADS, LINUX_INSTALL, LINUX_REPO_PAGE, RELEASES_URL, detectPlatform } from "@/lib/app";
import { LOGO } from "@/lib/config";
import { imgSrc } from "@/lib/format";
import { translate } from "@/lib/i18n";
import { useSite } from "./SiteProvider";
import { catStyle } from "./ui";

type Plat = "android" | "windows" | "linux";
interface Asset { name: string; size: number; browser_download_url: string; download_count: number }
interface Release { tag_name: string; published_at: string; assets: Asset[] }

const TXT = {
  si: {
    badge: "නොමිලේ · දැන්ම download කරන්න", h1a: "Kavora News", h1b: "දැන් app එකක් ලෙස",
    lead: "ශ්‍රී ලංකාවේ නවතම පුවත් — වැදගත් පුවත් දැනුම්දීම්, home screen widget, offline කියවීම සහ තවත් බොහෝ දේ. Android, Windows සහ Linux සඳහා.",
    dlFor: (p: string) => `${p} සඳහා download කරන්න`, other: "වෙනත් උපාංග", version: "Version", released: "නිකුත් කළේ", size: "ප්‍රමාණය",
    secure: "ආරක්ෂිතයි · Digital signature සහිතයි · දැන්වීම් නැත",
    featuresH: "App එකේ ඇති දේ", featuresP: "Website එකට වඩා වේගවත්, පහසු සහ ඔබටම ගැළපෙන අත්දැකීමක්.",
    f: [
      ["bell", "නවතම පුවත් දැනුම්දීම්", "වැදගත් පුවතක් පළ වූ විගසම phone එකට හෝ computer එකට දැනුම්දීමක්."],
      ["widget", "Home screen widget", "App එක විවෘත නොකර නවතම සිරස්තල home screen එකෙන්ම."],
      ["bookmark", "Offline කියවීම", "පුවත් සුරකින්න — අන්තර්ජාලය නැති වෙලාවකත් කියවන්න."],
      ["share", "එක tap එකෙන් share", "WhatsApp, Viber, Facebook වෙත පුවත් ක්ෂණිකව යවන්න."],
      ["text", "අකුරු ප්‍රමාණය", "ඔබේ ඇසට පහසු අකුරු ප්‍රමාණය තෝරාගන්න."],
      ["refresh", "එක tap එකෙන් update", "අලුත් version එකක් ආ විට වෙනස්කම් සමඟ popup එකක් — Update ඔබන්න, ඉවරයි."],
    ],
    choose: "ඔබේ උපාංගය තෝරන්න", rec: "නිර්දේශිතයි", recommended: "ඔබේ උපාංගයට",
    android: { d: "Android 7.0 හෝ ඊට ඉහළ · phone සහ tablet", main: "APK download කරන්න" },
    windows: { d: "Windows 10 / 11 · 64-bit", main: "Installer (.exe)", alt: "Portable (.zip)" },
    linux: { d: "Ubuntu, Debian, Fedora සහ තවත්", main: "Ubuntu / Debian (.deb)", alt2: "Fedora (.rpm)", alt3: "AppImage (ඕනෑම distro)", arm: "ARM64", cmdH: "Terminal එකෙන් එක command එකක් — updates system updates සමඟම", copy: "Copy", copied: "Copied ✓", repo: "Repository විස්තර" },
    howH: "Android එකේ install කරන ආකාරය", how: [
      ["ඉහත බොත්තමෙන් APK file එක download කරන්න.", ""],
      ["Download එක ඉවර වූ පසු notification එක හෝ Files → Downloads හි ඇති file එක ඔබන්න.", ""],
      ["\"Install unknown apps\" ඉල්ලුවොත් Settings → මෙම browser එකට Allow කරන්න.", ""],
      ["Install → Open. ඉවරයි! 🎉", ""],
    ],
    play: "Play Store හි නැති නිසා Android \"unknown app\" ලෙස අසයි — එය සාමාන්‍යයි. මෙම APK එක අපගේම digital signature එකෙන් සහතික කර ඇත.",
    iosH: "iPhone / iPad", iosP: "iOS app එක ඉක්මනින්. ඒ දක්වා Safari හි Share ⬆︎ → \"Add to Home Screen\" මගින් app එකක් ලෙස භාවිත කරන්න.",
    faqH: "නිතර අසන ප්‍රශ්න", faq: [
      ["App එක නොමිලේද?", "ඔව්, සම්පූර්ණයෙන්ම නොමිලේ. දැන්වීම් හෝ ගිණුමක් අවශ්‍ය නැත."],
      ["දැනුම්දීම් නවත්වන්නේ කෙසේද?", "App එකේ ⚙️ සැකසුම් → දැනුම්දීම් මඟින් ඕනෑම වෙලාවක off කළ හැක. සිංහල, English හෝ දෙකම තෝරාගත හැක."],
      ["Update කරන්නේ කෙසේද?", "අලුත් version එකක් ආ විට app එකම වෙනස්කම් සමඟ popup එකක් පෙන්වයි — Update ඔබන්න. Linux repo එකෙන් install කළා නම් system updates සමඟම update වේ. ඔබේ සුරැකි පුවත් ආරක්ෂිතයි."],
      ["Data වැඩිපුර යනවද?", "නැත. මෙය native app එකක් — පුවත් සහ පින්තූර cache කරන නිසා data භාවිතය අවමයි, offline වුණත් කියවිය හැක."],
    ],
    downloads: (n: string) => `Downloads ${n}+`, opensource: "Source code GitHub හි",
  },
  en: {
    badge: "Free · Download now", h1a: "Kavora News", h1b: "now as an app",
    lead: "Sri Lanka's latest news — breaking news alerts, a home screen widget, offline reading and more. For Android, Windows and Linux.",
    dlFor: (p: string) => `Download for ${p}`, other: "Other devices", version: "Version", released: "Released", size: "Size",
    secure: "Safe · Digitally signed · No ads",
    featuresH: "What's in the app", featuresP: "Faster, simpler and more personal than the website.",
    f: [
      ["bell", "Breaking news alerts", "Get a notification on your phone or computer the moment big news breaks."],
      ["widget", "Home screen widget", "The latest headlines on your home screen — no need to open the app."],
      ["bookmark", "Offline reading", "Save stories and read them even without internet."],
      ["share", "One-tap sharing", "Send stories to WhatsApp, Viber or Facebook instantly."],
      ["text", "Adjustable text size", "Pick the text size that is easiest on your eyes."],
      ["refresh", "One-tap updates", "When a new version is out you get a popup with what changed — tap Update and you're done."],
    ],
    choose: "Choose your device", rec: "Recommended", recommended: "For your device",
    android: { d: "Android 7.0 or newer · phones & tablets", main: "Download APK" },
    windows: { d: "Windows 10 / 11 · 64-bit", main: "Installer (.exe)", alt: "Portable (.zip)" },
    linux: { d: "Ubuntu, Debian, Fedora and more", main: "Ubuntu / Debian (.deb)", alt2: "Fedora (.rpm)", alt3: "AppImage (any distro)", arm: "ARM64", cmdH: "One terminal command — updates arrive with your system updates", copy: "Copy", copied: "Copied ✓", repo: "Repository details" },
    howH: "How to install on Android", how: [
      ["Download the APK file with the button above.", ""],
      ["When it finishes, tap the notification or open Files → Downloads and tap the file.", ""],
      ["If asked about \"Install unknown apps\", go to Settings and Allow it for your browser.", ""],
      ["Tap Install → Open. Done! 🎉", ""],
    ],
    play: "Android asks because the app isn't on the Play Store yet — that's normal. The APK is signed with our own digital certificate.",
    iosH: "iPhone / iPad", iosP: "An iOS app is coming. Until then, in Safari tap Share ⬆︎ → \"Add to Home Screen\" to use it like an app.",
    faqH: "Frequently asked questions", faq: [
      ["Is the app free?", "Yes, completely free. No ads and no account needed."],
      ["How do I turn off notifications?", "In the app open ⚙️ Settings → Notifications and switch them off any time. You can pick Sinhala, English or both."],
      ["How do I update?", "When a new version is out, the app shows a popup with what changed — just tap Update. If you installed from the Linux repository, it updates with your system updates. Your saved stories stay safe."],
      ["Does it use a lot of data?", "No. It's a native app that caches stories and images, so data use is minimal and you can read offline."],
    ],
    downloads: (n: string) => `${n}+ downloads`, opensource: "Source code on GitHub",
  },
} as const;

const NAMES: Record<Plat, string> = { android: "Android", windows: "Windows", linux: "Linux" };
const ICONS: Record<Plat, ReactNode> = { android: <Icon.android />, windows: <Icon.windows />, linux: <Icon.linux /> };

const mb = (b?: number) => (b ? `${(b / 1048576).toFixed(1)} MB` : "");

export function AppDownload() {
  const { lang, pool } = useSite();
  const L = TXT[lang];
  const [plat, setPlat] = useState<ReturnType<typeof detectPlatform>>("other");
  const [rel, setRel] = useState<Release | null>(null);
  const [openFaq, setOpenFaq] = useState<number | null>(0);

  useEffect(() => {
    setPlat(detectPlatform());
    const ctl = new AbortController();
    fetch(`https://api.github.com/repos/${APP_REPO}/releases/latest`, { signal: ctl.signal, headers: { Accept: "application/vnd.github+json" } })
      .then((r) => (r.ok ? r.json() : null)).then((j) => j && setRel(j)).catch(() => {});
    return () => ctl.abort();
  }, []);

  /** Find a release asset by pattern (ignores the stable-name copies so sizes match), or fall back to stable links. */
  const asset = useMemo(() => {
    const list = rel?.assets?.filter((a) => !/\.sig$|\.json$/.test(a.name)) ?? [];
    return (re: RegExp, fallback: string) => {
      const a = list.find((x) => re.test(x.name));
      return { url: a?.browser_download_url || fallback, size: a?.size };
    };
  }, [rel]);
  const dl = {
    android: asset(/android\.apk$|Android\.apk$/, DOWNLOADS.android),
    exe: asset(/x64-setup\.exe$|Setup\.exe$/, DOWNLOADS.windowsExe),
    zip: asset(/Portable\.zip$/, DOWNLOADS.windowsZip),
    deb: asset(/amd64\.deb$/, DOWNLOADS.linuxDeb),
    rpm: asset(/x86_64\.rpm$/, DOWNLOADS.linuxRpm),
    appimg: asset(/(amd64|x86_64)\.AppImage$/, DOWNLOADS.linuxAppImage),
    debArm: asset(/arm64\.deb$/, DOWNLOADS.linuxDebArm),
    appimgArm: asset(/aarch64\.AppImage$/, DOWNLOADS.linuxAppImageArm),
    rpmArm: asset(/aarch64\.rpm$/, DOWNLOADS.linuxRpmArm),
  };
  const total = rel?.assets?.reduce((s, a) => s + (/\.(apk|exe|msi|zip|deb|rpm|AppImage)$/.test(a.name) ? a.download_count : 0), 0) || 0;
  const version = rel?.tag_name?.replace(/^v/, "");
  const released = rel?.published_at ? new Date(rel.published_at).toLocaleDateString(lang === "si" ? "si-LK" : "en-GB", { day: "numeric", month: "long", year: "numeric" }) : "";

  const primary: Plat | null = plat === "android" ? "android" : plat === "windows" ? "windows" : plat === "linux" ? "linux" : null;
  const primaryHref = primary === "android" ? dl.android : primary === "windows" ? dl.exe : primary === "linux" ? dl.deb : null;
  const headlines = pool().slice(0, 4);

  return (
    <div className="appdl">
      {/* ---------------- hero ---------------- */}
      <section className="ad-hero">
        <div className="ad-glow" aria-hidden="true" />
        <div className="wrap ad-hero-in">
          <div className="ad-copy">
            <span className="ad-badge"><i />{L.badge}</span>
            <h1>{L.h1a}<span>{L.h1b}</span></h1>
            <p className="ad-lead">{L.lead}</p>
            <div className="ad-cta">
              {primary && primaryHref ? (
                <a className="ad-btn main" href={primaryHref.url} rel="noopener">
                  <span className="ad-btn-ic">{ICONS[primary]}</span>
                  <span><small>{L.recommended}</small><b>{L.dlFor(NAMES[primary])}</b></span>
                  <Icon.download className="ad-dl" />
                </a>
              ) : (
                <a className="ad-btn main" href="#devices">
                  <span className="ad-btn-ic"><Icon.download /></span>
                  <span><small>Android · Windows · Linux</small><b>{L.choose}</b></span>
                </a>
              )}
              <a className="ad-btn ghost" href="#devices">{L.other} <Icon.chevron /></a>
            </div>
            <div className="ad-facts">
              {version ? <span><b>v{version}</b>{L.version}</span> : null}
              {primaryHref?.size ? <span><b>{mb(primaryHref.size)}</b>{L.size}</span> : null}
              {released ? <span><b>{released}</b>{L.released}</span> : null}
              {total >= 10 ? <span><b>{total.toLocaleString()}</b>Downloads</span> : null}
            </div>
            <p className="ad-secure"><Icon.check />{L.secure}</p>
          </div>

          {/* phone mockup with live headlines */}
          <div className="ad-visual" aria-hidden="true">
            <div className="ad-desk">
              <div className="dk-bar"><i /><i /><i /><span>Kavora News</span></div>
              <div className="dk-body">
                <div className="dk-hero" style={catStyle(headlines[0]?.category || "local")}>
                  {headlines[0]?.image ? <img src={imgSrc(headlines[0].image)} alt="" /> : null}
                  <b>{headlines[0]?.title}</b>
                </div>
                <div className="dk-lines"><i /><i /><i /><i /></div>
              </div>
            </div>
            <div className="ad-phone">
              <div className="ph-notch" />
              <div className="ph-screen">
                <div className="ph-notif">
                  <img src="/assets/img/icon-192.png" alt="" />
                  <span><small>Kavora News · now</small><b>{headlines[0]?.title || "Kavora News"}</b></span>
                </div>
                <div className="ph-top">
                  <img src={LOGO.light} alt="" className="lt" />
                  <img src={LOGO.dark} alt="" className="dk" />
                </div>
                <div className="ph-feed">
                  {headlines.slice(1, 4).map((h) => (
                    <div key={h.id} className="ph-item" style={catStyle(h.category)}>
                      <span className="ph-th">{h.image ? <img src={imgSrc(h.image)} alt="" /> : null}</span>
                      <span><em>{translate(lang, h.category)}</em><b>{h.title}</b></span>
                    </div>
                  ))}
                </div>
                <div className="ph-nav"><i className="on" /><i /><i /><i /><i /></div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ---------------- features ---------------- */}
      <section className="wrap ad-sec">
        <div className="ad-sec-head"><h2>{L.featuresH}</h2><p>{L.featuresP}</p></div>
        <div className="ad-feats">
          {L.f.map(([ic, h, p], i) => {
            const I = Icon[ic as keyof typeof Icon];
            return (
              <div key={h} className="ad-feat" style={{ ["--d" as string]: `${i * 60}ms` }}>
                <span className="af-ic"><I /></span><h3>{h}</h3><p>{p}</p>
              </div>
            );
          })}
        </div>
      </section>

      {/* ---------------- devices ---------------- */}
      <section className="wrap ad-sec" id="devices">
        <div className="ad-sec-head"><h2>{L.choose}</h2>{version ? <p>v{version}{released ? ` · ${released}` : ""}</p> : null}</div>
        <div className="ad-devs">
          <DevCard plat="android" rec={primary === "android"} recLabel={L.rec} desc={L.android.d}>
            <a className="kx-btn primary block" href={dl.android.url}><Icon.download />{L.android.main}<em>{mb(dl.android.size)}</em></a>
          </DevCard>
          <DevCard plat="windows" rec={primary === "windows"} recLabel={L.rec} desc={L.windows.d}>
            <a className="kx-btn primary block" href={dl.exe.url}><Icon.download />{L.windows.main}<em>{mb(dl.exe.size)}</em></a>
            <a className="kx-btn ghost block" href={dl.zip.url}>{L.windows.alt}<em>{mb(dl.zip.size)}</em></a>
          </DevCard>
          <DevCard plat="linux" rec={primary === "linux"} recLabel={L.rec} desc={L.linux.d}>
            <a className="kx-btn primary block" href={dl.deb.url}><Icon.download />{L.linux.main}<em>{mb(dl.deb.size)}</em></a>
            <a className="kx-btn ghost block" href={dl.rpm.url}>{L.linux.alt2}<em>{mb(dl.rpm.size)}</em></a>
            <a className="kx-btn ghost block" href={dl.appimg.url}>{L.linux.alt3}<em>{mb(dl.appimg.size)}</em></a>
            <div className="ad-arm">{L.linux.arm}: <a href={dl.debArm.url}>.deb</a> · <a href={dl.rpmArm.url}>.rpm</a> · <a href={dl.appimgArm.url}>AppImage</a></div>
            <LinuxCmd title={L.linux.cmdH} copy={L.linux.copy} copied={L.linux.copied} repo={L.linux.repo} />
          </DevCard>
        </div>
        <div className={`ad-ios${plat === "ios" ? " hl" : ""}`}>
          <span className="ad-ios-ic"></span>
          <div><b>{L.iosH}</b><p>{L.iosP}</p></div>
        </div>
      </section>

      {/* ---------------- android steps ---------------- */}
      <section className="wrap ad-sec">
        <div className="ad-how">
          <div>
            <h2>{L.howH}</h2>
            <ol className="ad-steps">
              {L.how.map(([s], i) => <li key={i}><span>{i + 1}</span><p>{s}</p></li>)}
            </ol>
            <p className="ad-note"><Icon.info />{L.play}</p>
          </div>
          <div className="ad-faq">
            <h2>{L.faqH}</h2>
            {L.faq.map(([q, a], i) => (
              <div key={q} className={`fq${openFaq === i ? " open" : ""}`}>
                <button onClick={() => setOpenFaq(openFaq === i ? null : i)} aria-expanded={openFaq === i}>{q}<Icon.chevron /></button>
                <div className="fq-a"><p>{a}</p></div>
              </div>
            ))}
          </div>
        </div>
        <p className="ad-foot">
          <a href={RELEASES_URL} target="_blank" rel="noopener">GitHub Releases</a> · <a href={`https://github.com/${APP_REPO}`} target="_blank" rel="noopener">{L.opensource}</a>
        </p>
      </section>
    </div>
  );
}

function DevCard({ plat, rec, recLabel, desc, children }: { plat: Plat; rec: boolean; recLabel: string; desc: string; children: ReactNode }) {
  return (
    <div className={`ad-dev ${plat}${rec ? " is-rec" : ""}`}>
      {rec ? <span className="ad-rec">{recLabel}</span> : null}
      <span className="ad-dev-ic">{ICONS[plat]}</span>
      <h3>{NAMES[plat]}</h3>
      <p>{desc}</p>
      <div className="ad-dev-btns">{children}</div>
    </div>
  );
}

function LinuxCmd({ title, copy, copied, repo }: { title: string; copy: string; copied: string; repo: string }) {
  const [ok, setOk] = useState(false);
  return (
    <div className="ad-cmd">
      <small>{title}</small>
      <div className="ad-cmd-row">
        <code>{LINUX_INSTALL}</code>
        <button type="button" onClick={() => { navigator.clipboard?.writeText(LINUX_INSTALL).then(() => { setOk(true); setTimeout(() => setOk(false), 1800); }).catch(() => {}); }}>{ok ? copied : copy}</button>
      </div>
      <a href={LINUX_REPO_PAGE} target="_blank" rel="noopener">{repo} →</a>
    </div>
  );
}
