# context_saurabh.md: Nirvana Overseas (Saurabh's work)

_Last updated: 2026-12-19_

Read this to catch up on the Nirvana work, or to borrow ideas and tools for Glint.
Glint's context is in `glint-website/context_niharika.md`.

---

## 1. The business

- **Nirvana Overseas** is a home-textile export manufacturer in Noida, India, run by Saurabh's father. It has about 35 years of production experience.
- Products: cushion covers (the bulk of the range), kitchen towels, aprons, oven gloves, pot holders, table linen (cloths, runners, placemats, napkins), chair pads, duvet sets and tote bags.
- **The gap is marketing and finding buyers, not production.** The site copy leans on production strength: export experience, customisation and craftsmanship.
- Facts the owner has confirmed may be published: "25+ international clients" and "4,000 sq ft Noida facility". Instagram: @nirvanaoverseas.
- Be careful about publishing designs that are exclusive to an existing buyer.

## 2. Where things live

| What | Where |
|---|---|
| Live site | https://www.nirvanaoverseas.com |
| GitHub repo | Saurabh528/nirvana-overseas-website (push to `main` deploys `site/`) |
| This folder | `nirvana_overseas_website/` |
| Factory decks (source photos) | `*.pptx` in the root, plus the towel design list in `.xlsx` |
| Product catalogue | `catalog.json`: 132 products, 131 publishable |
| Product photos | `assets/originals/` (from decks), `assets/styled/` (AI-restaged in interiors) |
| Page templates | `templates/` (Jinja2). Edit copy here, **never** in `site/*.html` |
| Generated site | `site/` (only this folder is published) |
| Pipeline scripts | `scripts/` |
| Audit & plan | `docs/website-audit.md` |
| Design references | `research/instagram/`, `research/anim/` |

## 3. The pipeline (how products get onto the site)

```bash
python3 -m venv .venv && .venv/bin/pip install python-pptx Pillow openpyxl jinja2
.venv/bin/python scripts/extract_products.py      # PPT decks -> photos + catalog.json
.venv/bin/python scripts/enrich_catalog.py        # names + descriptions
.venv/bin/python scripts/generate_backgrounds.py  # AI restaging of photos (needs VPN to the Azure image endpoint)
.venv/bin/python scripts/build_site_data.py       # -> site/data/products.js + webp images
.venv/bin/python scripts/build_pages.py           # -> all pages, product pages, sitemap
.venv/bin/python scripts/serve.py                 # local preview at http://127.0.0.1:8790/
```

- Company details, categories and navigation live at the top of `scripts/build_pages.py`.
- `extract_products.py` overwrites `catalog.json`, so always run `enrich_catalog.py` after it.
- To hide a product, set `"publishable": false` in `enrich_catalog.py`.

**Reusable for Glint:** the decks → catalogue → AI restaging → site-data flow would also work for Glint's jewellery photos.

## 4. What's been built (timeline)

1. Extracted products from 4 factory decks; AI-restaged photos on mood-matched backgrounds.
2. Rebuilt the site as a B2B home-textiles catalogue with bedding, kitchen and table ranges.
3. Added motion: scroll-driven section animations, a "collection worlds" stage, and a scroll-scrubbed **fibre → finished product → packed carton** journey on the home page.
4. Acted on first user feedback:
   - packing finale at the end of the journey
   - plainer CTAs ("Get a quote" / "Request a sample")
   - a 4-step contact form, one question at a time, with a saved draft
   - fixed the phone menu not scrolling on iPhone
5. **2026-12-16:** moved the site off Wix onto www.nirvanaoverseas.com (GitHub Pages, HTTPS on).

## 5. Hosting & domain (don't break these)

- DNS is still managed in the **Wix account**, so keep that account even if Wix Premium is cancelled.
- Current records: 4 A records `185.199.108–111.153` and a CNAME `www → saurabh528.github.io`.
- **Never touch the MX / TXT (SPF) records**: company email runs through GoDaddy (secureserver.net).

## 6. Open items

- [ ] Contact form only opens the visitor's email app. Set `FORM_ENDPOINT` in `site/js/main.js` to a Formspree/Web3Forms URL so no enquiry is lost.
- [ ] Fill or remove the **Placeholder** boxes on About, Capabilities, Fabrics, Responsibility and Resources.
- [ ] Confirm which designs are free to publish.
- [ ] Christmas fabric compositions; MOQ and lead-time info.
- [ ] Kitchen & Table sets use placeholder refs (SET-MUSHROOM / SET-PLAID).
- [ ] Later: AI-automated design, marketing, and buyer outreach/pitch emails.

## 7. Ideas worth sharing with Glint

- AI restaging of product photos into lifestyle scenes (`scripts/generate_backgrounds.py`).
- Scroll-driven motion and storytelling (`site/js/motion.js`, `site/css/motion.css`).
- Stepped "one question at a time" enquiry form.
- Content-hashed CSS/JS links, so visitors never see stale files after an update.

## 8. Daily log

_Add newest on top: date, what changed, anything the other site could reuse._

- **2026-12-19:** Set up shared context files with Glint. Glint moved into `glint-website/` inside this folder; it has its own git repo and is ignored by Nirvana's repo.
- **2026-12-16:** Site live on www.nirvanaoverseas.com.
