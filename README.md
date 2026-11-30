# Nirvana Overseas website + product pipeline

## Layout
- `*.pptx`: source product decks from the factory
- `catalog.json`: every product (ref, size, spec, name, description, scene, publishable flag)
- `assets/originals/`: product photos extracted from the decks (slide crop/rotation applied)
- `assets/styled/`: the same products restaged in interiors by gpt-image-2.5-sunburst
- `site/`: the static website (no build step; host anywhere: Netlify, Vercel, Cloudflare Pages, S3)
- `scripts/`: the pipeline

## Pipeline
```bash
python3 -m venv .venv && .venv/bin/pip install python-pptx Pillow
.venv/bin/python scripts/extract_products.py      # PPTs -> assets/originals + catalog.json
.venv/bin/python scripts/enrich_catalog.py        # adds names/descriptions from scripts/product_analysis.py
.venv/bin/python scripts/generate_backgrounds.py  # restages photos (needs VPN to the Azure endpoint)
.venv/bin/python scripts/build_site_data.py       # -> site/data/products.js + webp images
```
Re-running `extract_products.py` overwrites `catalog.json`, so run `enrich_catalog.py` after it.
To regenerate a single product: `generate_backgrounds.py 2408-01 --force`, then `build_site_data.py`.
To hide a product from the site, set `"publishable": false` in `enrich_catalog.py`.

## Preview
```bash
cd site && python3 -m http.server 8790   # http://127.0.0.1:8790
```

## Before going live
- The contact form opens the visitor's email app (mailto). Swap in Formspree, Web3Forms or a small backend to capture leads reliably.
- Confirm which designs are free to publish (not exclusive to existing buyers).
- Fill in Christmas fabric compositions and MOQ/lead-time info.
