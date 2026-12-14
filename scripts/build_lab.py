"""Build the animation test copy of the site in site/lab/.

Every page in site/ (home, catalogue pages and all product pages) is copied into site/lab/ with
lab.css and lab.js added, a noindex tag, and internal page links pointed at the lab copies, so the
whole test site can be clicked through. Styles, scripts and images are shared with the real site.

  .venv/bin/python scripts/build_lab.py
"""
import hashlib
import re
import shutil
import sys
from pathlib import Path

SITE = Path(__file__).resolve().parent.parent / "site"
LAB = SITE / "lab"
sys.path.insert(0, str(Path(__file__).resolve().parent))
from build_pages import BASE  # noqa: E402

# href="/BASE/" and href="/BASE/<page>.html" or "/BASE/product/<id>.html", with optional ?query/#hash
LINK = re.compile(r'href="' + re.escape(BASE) + r'/((?:product/)?[\w-]+\.html)?([?#][^"]*)?"')


def version(name: str) -> str:
    """Short content hash, so browsers fetch lab.css/lab.js again whenever they change."""
    return hashlib.sha1((LAB / name).read_bytes()).hexdigest()[:8]


def convert(html: str) -> str:
    html = LINK.sub(lambda m: f'href="{BASE}/lab/{m.group(1) or ""}{m.group(2) or ""}"', html)
    html = html.replace("<head>", '<head>\n<meta name="robots" content="noindex">', 1)
    html = html.replace("</head>", f'<link rel="stylesheet" href="{BASE}/lab/lab.css?v={version("lab.css")}">\n</head>', 1)
    html = html.replace("</body>", f'<script src="{BASE}/lab/lab.js?v={version("lab.js")}"></script>\n</body>', 1)
    return html


def main():
    for p in LAB.rglob("*.html"):
        p.unlink()
    shutil.rmtree(LAB / "product", ignore_errors=True)
    pages = sorted(SITE.glob("*.html")) + sorted((SITE / "product").glob("*.html"))
    for src in pages:
        dst = LAB / src.relative_to(SITE)
        dst.parent.mkdir(parents=True, exist_ok=True)
        dst.write_text(convert(src.read_text()))
    print(f"{len(pages)} pages → {LAB.relative_to(SITE.parent)}/")


if __name__ == "__main__":
    main()
