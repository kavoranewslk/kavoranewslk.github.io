# 📰 Kavora News — kavoranewslk.github.io

ශ්‍රී ලංකාවේ නවතම පුවත් **සිංහලෙන් සහ English වලින්** එකම තැනකින්.
🌐 **https://kavoranewslk.github.io**

- ✍️ **Kavora News කණ්ඩායමේම පුවත් පමණයි** — Markdown file එකක් commit කළාම මිනිත්තු 1–2න් live
- ⏰ **Scheduled posts** — අනාගත `date:` එකක් දුන්නොත් ඒ වෙලාවට ඉබේම publish වෙනවා (පැයකට සැරයක් check කරනවා)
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
| `category` | `local` · `world` · `business` · `sports` · `tech` · `entertainment` · `health` · `politics` |
| `featured: true` | මුල් පිටුවේ ලොකු ප්‍රධාන පුවත ලෙස (දින 3ක්) |
| `breaking: true` | උඩ "නවතම" ticker එකේ දිගටම පෙන්වයි |
| `draft: true` | publish නොකර තියාගන්න |
| `date` අනාගතයේ | ඒ වෙලාවට auto publish |

## ⚙️ Settings

- Social media links / email: `assets/js/app.js` උඩම තියෙන `SITE` object එක
- පාට: `assets/css/style.css` උඩ `--brand` variable එක
- Menu එකේ අංශ: `assets/js/app.js` එකේ `CATS`

## 🖥️ Local එකේ run කරන්න

```bash
pip install -r scripts/requirements.txt
python scripts/build.py          # articles build
python -m http.server 8080       # http://localhost:8080
```

## 📁 Structure

```
index.html            මුල් පිටුව + category / search / source pages
about.html, 404.html
assets/css|js|img     design, logic, logo/icons
content/articles/*.md ඔබේ පුවත් (Markdown)
templates/article.html  article page template
scripts/build.py      Markdown → news/*.html, data/articles.json, feed.xml, sitemap.xml
data/, news/          build එකෙන් හැදෙන files
```

> ℹ️ Scheduled posts වලට පාවිච්චි කරන hourly workflow එක, repo එකේ දින 60ක් commit නැත්නම් GitHub නවත්වනවා. සාමාන්‍ය commit/publish වලට බලපාන්නේ නැහැ.

## 🎨 Logo / Brand files

`assets/img/brand/` folder එකේ:

| File | භාවිතය |
|---|---|
| `kavora-logo.svg` / `.png` | ප්‍රධාන logo එක (සුදු පසුබිමට) |
| `kavora-logo-dark.svg` / `.png` | අඳුරු පසුබිමට |
| `kavora-logo-horizontal.svg` / `-dark.svg` | Website header / footer |
| `kavora-icon.svg` | Globe icon එක පමණක් (favicon) |
| `kavora-wordmark.svg` | KAVORA NEWS badge එක පමණක් |
| `kavora-profile-picture.png` | Facebook / YouTube / TikTok profile picture (1024×1024) |
| `kavora-facebook-cover.png` | Facebook cover photo (1640×624) |

පාට: Crimson `#C8102E` · Navy `#0B1F3A` · Gold `#F2B705`
