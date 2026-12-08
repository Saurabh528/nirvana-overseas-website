# Nirvana Overseas website + product pipeline

## Layout
- `*.pptx`: source product decks from the factory
- `Best quality RC cotton woven k towels.xlsx`: real design numbers (2402-25…34) for the towel deck, whose slides all say 2402-02 A
- `mockups/`: coordinated kitchen & table design boards (no deck); listed in `MOCKUPS` in `extract_products.py`
- `catalog.json`: every product (ref, size, spec, name, description, scene, publishable flag)
- `assets/originals/`: product photos extracted from the decks (slide crop/rotation applied)
- `assets/styled/`: the same products restaged in interiors by gpt-image-2.5-sunburst
- `templates/`: page templates (Jinja2). Edit copy here, never in `site/*.html`, which is generated
- `site/`: the generated static website, deployed to GitHub Pages by `.github/workflows/pages.yml` on every push to main. Paths are prefixed with `BASE` in `build_pages.py` (`/nirvana-overseas-website` until a custom domain is set)
- `docs/website-audit.md`: audit, sitemap, messaging and conversion plan, plus facts to verify before launch
- `scripts/`: the pipeline

## Pipeline
```bash
python3 -m venv .venv && .venv/bin/pip install python-pptx Pillow openpyxl jinja2
.venv/bin/python scripts/extract_products.py      # PPTs -> assets/originals + catalog.json
.venv/bin/python scripts/enrich_catalog.py        # adds names/descriptions from scripts/product_analysis.py
.venv/bin/python scripts/generate_backgrounds.py  # restages photos (needs VPN to the Azure endpoint)
.venv/bin/python scripts/build_site_data.py       # -> site/data/products.js + webp images
.venv/bin/python scripts/build_pages.py           # -> every page, product/<id>.html, sitemap.xml, robots.txt
```
Company details, categories, navigation, customisation options and buyer types live at the top of `build_pages.py`.
CSS/JS/data links carry a content hash, so browsers always fetch the latest files after a rebuild.
`site/product/example-cotton-canvas-apron.html` is the product-page template filled with labelled placeholder content (images from `scripts/generate_example_apron.py`); it is noindex and not linked from the catalogue.
Re-running `extract_products.py` overwrites `catalog.json`, so run `enrich_catalog.py` after it.
To regenerate a single product: `generate_backgrounds.py 2408-01 --force`, then `build_site_data.py`.
To hide a product from the site, set `"publishable": false` in `enrich_catalog.py`.

## Preview
```bash
.venv/bin/python scripts/serve.py          # http://127.0.0.1:8790/nirvana-overseas-website/ (same path as live; no browser caching)
```

## Before going live
- The quote form opens the visitor's email app until `FORM_ENDPOINT` in `site/js/main.js` is set to a Formspree/Web3Forms URL. Set it before launch so no enquiry is lost.
- Fill or remove every box marked **Placeholder** (Capabilities, Responsibility, About, Fabrics, Resources) and check the facts list in `docs/website-audit.md`.
- Confirm which designs are free to publish (not exclusive to existing buyers).
- Fill in Christmas fabric compositions and MOQ/lead-time info.
- Kitchen & Table sets use placeholder refs SET-MUSHROOM / SET-PLAID and have no composition yet.
