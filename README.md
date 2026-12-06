# 📰 Kavora News — kavoranewslk.github.io

ශ්‍රී ලංකාවේ නවතම පුවත් **සිංහලෙන් සහ English වලින්** එකම තැනකින්.
🌐 **https://kavoranewslk.github.io**

- ⚡ සෑම **මිනිත්තු 30කටම** RSS මූලාශ්‍රවලින් පුවත් auto-update වෙනවා (GitHub Actions)
- ✍️ ඔබේම පුවත් **Markdown** වලින් ලියන්න → *Kavora විශේෂ* අංශයට වැටෙනවා
- 🌙 Dark mode · 🔍 සෙවුම · 📱 Mobile / PWA (Add to Home screen) · 🔗 Facebook/WhatsApp share
- 🔎 SEO: Open Graph, JSON-LD, sitemap.xml, RSS feed

---

## ✍️ අලුත් පුවතක් දාන්නේ කොහොමද? (GitHub website එකෙන්ම)

1. `content/articles/` folder එකට යන්න → **Add file → Create new file**
2. නම: `2026-12-10-my-story.md` වගේ
3. `content/articles/_TEMPLATE.md` එකේ තියෙන දේ copy කරලා, මාතෘකාව / පුවත වෙනස් කරන්න
4. රූපයක් තියෙනවා නම් `assets/img/articles/` folder එකට **Upload files** කරලා `image:` එකට ඒ path එක දෙන්න
5. **Commit changes** ඔබන්න → මිනිත්තු 1–2කින් site එකේ live! 🎉

| Field | තේරුම |
|---|---|
| `lang` | `si` (සිංහල) හෝ `en` (English) |
| `category` | `local` · `world` · `business` · `sports` · `tech` |
| `featured: true` | මුල් පිටුවේ ලොකු ප්‍රධාන පුවත ලෙස (දින 3ක්) |
| `draft: true` | publish නොකර තියාගන්න |

## 📡 පුවත් මූලාශ්‍ර වෙනස් කරන්න

`scripts/sources.json` edit කරන්න. එක source එකක්:

```json
{ "name": "ලංකාදීප", "site": "https://www.lankadeepa.lk", "lang": "si",
  "category": "auto", "default": "local", "url": "https://www.lankadeepa.lk/rss/latest_news/1", "tz": "+05:30" }
```
`category: "auto"` නම් මාතෘකාවේ වචන අනුව auto-classify වෙනවා.
වැඩ නොකරන (block වෙන) feeds ඉබේම skip වෙනවා — site එක කැඩෙන්නේ නැහැ.

## ⚙️ Settings

- Social media links / email: `assets/js/app.js` උඩම තියෙන `SITE` object එක
- පාට: `assets/css/style.css` උඩ `--brand` variable එක
- Update වෙලාව: `.github/workflows/deploy.yml` එකේ `cron`

## 🖥️ Local එකේ run කරන්න

```bash
pip install -r scripts/requirements.txt
python scripts/build.py          # පුවත් fetch + articles build
python -m http.server 8080       # http://localhost:8080
```

## 📁 Structure

```
index.html            මුල් පිටුව + category / search / source pages
about.html, 404.html
assets/css|js|img     design, logic, logo/icons
content/articles/*.md ඔබේ පුවත් (Markdown)
templates/article.html  article page template
scripts/build.py      RSS fetch + Markdown → news/*.html, feed.xml, sitemap.xml
scripts/sources.json  RSS මූලාශ්‍ර ලැයිස්තුව
data/*.json, news/    build එකෙන් හැදෙන files
```

> ⚠️ GitHub schedule workflows, repo එකේ **දින 60ක් කිසිම commit එකක් නැත්නම්** නතර වෙනවා. මාසෙකට සැරයක්වත් පුවතක් දැම්මොත් ප්‍රශ්නයක් නැහැ (නැත්නම් Actions tab එකෙන් *Enable workflow*).
