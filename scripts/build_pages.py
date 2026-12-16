"""Render the website pages from templates/ + site/data/products.js.

  .venv/bin/python scripts/build_site_data.py   # products.js + images (run first)
  .venv/bin/python scripts/build_pages.py       # every HTML page, product pages, sitemap

Outputs (all in site/): index, products, product/<id>.html (one per product), about, capabilities,
responsibility, fabrics, resources, contact, collections (redirect), sitemap.xml, robots.txt.
Edit copy in templates/*.html; edit shared data (company details, categories, nav) here.
"""
import datetime, hashlib, json, re, shutil
from pathlib import Path
from jinja2 import Environment, FileSystemLoader, select_autoescape
from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
SITE = ROOT / "site"
# Where the site is served: www.nirvanaoverseas.com (GitHub Pages custom domain, see site/CNAME),
# so pages live at the root. To serve it from https://saurabh528.github.io/nirvana-overseas-website
# again, set BASE = "/nirvana-overseas-website" and SITE_URL = "https://saurabh528.github.io" + BASE.
BASE = ""
SITE_URL = "https://www.nirvanaoverseas.com"

COMPANY = dict(
    email="info@nirvanaoverseas.com", email_direct="abhay@nirvanaoverseas.com",
    phone="+91 99532 69088", phone_tel="+919953269088", phone2="+91 87001 17769", phone2_tel="+918700117769",
    whatsapp="https://wa.me/919953269088", instagram="https://www.instagram.com/nirvanaoverseas/", city="Noida, India",
    address="B-79, 1st &amp; 2nd Floor, Sector-64<br>Noida, Gautam Buddh Nagar 201301, India",
    address_short="B-79, Sector-64, Noida 201301, India")

CATEGORIES = [  # slug, name, short line, page lead, hero product
    ("cushion-covers", "Cushion covers", "embroidered, woven, printed",
     "Square and lumbar cushion covers in cotton, linen-look, handloom and plush: embroidery, beadwork, tufting, prints and weaves. Every design can be adapted in colour, size and fabric.", "2408-03"),
    ("kitchen-textiles", "Kitchen textiles", "aprons, oven gloves, towels",
     "Aprons, oven gloves, double oven gloves, pot holders and kitchen towels, including woven 190 gsm recycled cotton towel sets.", "mf-apron"),
    ("table-linen", "Table linen", "tablecloths, runners, placemats",
     "Tablecloths, table runners, placemats and napkins, printed or solid, in coordinated colourways.", "hp-placemat"),
    ("table-kitchen-sets", "Coordinated ranges", "one print, every piece",
     "Complete ranges in one print: tablecloths, runners, placemats, napkins, chair pads, cushions, aprons, oven gloves, pot holders, towels and totes.", "harvest-plaid-set"),
    ("bedding", "Bedding", "duvet cover sets",
     "100% cotton duvet cover sets with matching pillow cases, in rotary prints and yarn-dyed pinstripes, with a solid back.", "nr-250225-01"),
    ("lifestyle", "Lifestyle", "tote bags",
     "Printed cotton tote bags that coordinate with our kitchen and table ranges.", "mf-tote"),
]
COLORS = {"Blue": "#3c5a86", "Red & Rust": "#a8492f", "Green": "#617a52", "Gold & Mustard": "#c99a2e",
          "Pink & Lilac": "#d7a3b3", "Brown & Charcoal": "#5b4436", "Neutral": "#e6dccb"}
CUSTOMISE = {
    "cushion-covers": ["Colourways matched to your palette", "Sizes, in square and lumbar formats",
                       "Base fabric and back fabric", "Embroidery, beadwork, tufting, print or weave technique",
                       "Trims: tassels, pom-poms, fringe, piping", "Closure type", "Your labels, swing tags and packaging"],
    "kitchen-textiles": ["Colourways and print artwork", "Weave: herringbone, chevron, waffle, gingham or stripe",
                         "Set composition: singles, pairs or sets of three", "Size and hem finish, hanging loop",
                         "Printed or embroidered branding", "Labels, bands and retail packaging"],
    "table-linen": ["Print artwork, scale and colourway", "Solid or printed versions, and reversible designs",
                    "Sizes: round, square and rectangular tablecloths; runner and placemat dimensions",
                    "Hem finish: plain, mitred corners or contrast binding", "Base fabric", "Labels and packaging"],
    "lifestyle": ["Print artwork and colourway", "Size, gusset and handle length", "Lining and inner pocket",
                  "Printed or embroidered branding", "Labels and packaging"],
    "table-kitchen-sets": ["Which pieces make up the range", "Print scale and colourway",
                           "Solid accent colour for trims, pockets and reverses", "Sizes for tablecloths, runners and placemats",
                           "Base fabric", "Labels and packaging"],
    "bedding": ["Print artwork and colourways", "Yarn-dyed stripes and checks", "Sizes to your market's standard",
                "Closure: buttons or zip", "Back fabric", "Labels and packaging"],
}
BUYERS = [  # value, label, note shown on the form
    ("retail", "Retail chain", "For retail programmes, tell us your price point, ranging dates and store count so we can plan colourways and quantities."),
    ("brand", "Home décor or lifestyle brand", "Share your brand references and the season you are developing; we can sample in your palette."),
    ("wholesale", "Wholesaler or importer", "Tell us the designs and quantities per colourway, and your destination port."),
    ("hospitality", "Hospitality group or hotel", "Tell us the properties, the items (e.g. cushions, table linen) and any fabric requirements; we can match your interiors."),
    ("private-label", "Private-label business", "Tell us about your labels, tags and packaging, and whether designs must be exclusive to you."),
    ("other", "Other", ""),
]
SEGMENTS = [
    dict(key="retail", title="Retail", cta="Retail enquiries", text="Seasonal ranges in coordinated colourways, sampled to your price point and delivered to your ranging dates."),
    dict(key="wholesale", title="Wholesale & import", cta="Wholesale enquiries", text="Catalogue designs with clear MOQs, FOB pricing and repeat production."),
    dict(key="hospitality", title="Hospitality", cta="Hospitality enquiries", text="Cushions, table and kitchen linen developed to match your interiors, in the quantities your properties need."),
    dict(key="private-label", title="Private label", cta="Private-label enquiries", text="Products developed for your brand, finished with your labels, tags and packaging."),
]
CAPABILITIES = [
    ("Product development", "From mood board or reference to artwork, colourways and physical samples."),
    ("Manufacturing & sourcing", "Our own facility in Noida and partner manufacturers across India."),
    ("Customisation", "Colour, size, fabric, technique, trims and set composition adapted to your range."),
    ("Private label", "Your labels, swing tags, bands and packaging."),
    ("Quality control", "Approved sample first; every piece checked before packing."),
]
FABRICS = [  # name, description, regex over product spec/visual
    ("Cotton slub", "Cotton with an irregular slub yarn for a textured, natural look; a base for embroidery and dyed cushion covers.", r"slub"),
    ("Cotton duck", "A dense plain-weave cotton canvas that takes print, embroidery and pearl or bead handwork well.", r"\bduck\b"),
    ("Chambray", "Lightweight cotton woven with a coloured warp and white weft for a soft, heathered tone.", r"chambray"),
    ("Gauze linen", "Airy open-weave linen-look fabric, finished here with crochet pom-pom lace.", r"gauze"),
    ("Handloom cotton", "Cotton woven on handlooms with bobble, rib and diamond textures.", r"\bhandwoven|handloom"),
    ("Recycled cotton, woven 190 gsm", "Recycled cotton yarn (80/20), 2/20s x 10s, woven in waffle, herringbone, dobby, gingham and stripe.", r"recycled"),
    ("Cotton 20s x 20s, rotary printed", "100% cotton plain weave for bedding, rotary printed on the front with a solid back.", r"rotary"),
    ("Yarn-dyed pinstripe", "100% cotton woven from dyed yarns (2/30s x 10s) for crisp stripes that do not fade like a print.", r"yarn-dyed [a-z ]*pinstripe"),
    ("Faux fur & plush", "Soft plush and faux fur bases for winter and festive ranges, embroidered in silver and white.", r"faux fur|plush"),
]

SET_PIECES = {"mushroom-forest-set": "mf-", "harvest-plaid-set": "hp-"}

env = Environment(loader=FileSystemLoader(ROOT / "templates"), autoescape=select_autoescape(["html"]),
                  trim_blocks=True, lstrip_blocks=True)


def with_base(html):
    """Prefix root-relative href/src paths ("/x") with BASE; leaves "//host" and full URLs alone."""
    return re.sub(r'((?:href|src)=")/(?!/)', r"\g<1>" + BASE + "/", html) if BASE else html


def short_hash(*paths):
    h = hashlib.md5()
    for p in paths: h.update(Path(p).read_bytes())
    return h.hexdigest()[:8]


def load_products():
    t = (SITE / "data" / "products.js").read_text()
    return json.loads(t[t.index("=") + 1:].rstrip().rstrip(";"))


def cap(s):
    return s[:1].upper() + s[1:] if s else s


def pdp_context(p, cat):
    """Spec rows, tabs and terms for a real catalogue product. Values we don't hold are never invented."""
    specs = [("Product code", p["ref"]), ("Category", p["category"])]
    if p.get("collectionName"): specs.append(("Collection", p["collectionName"]))
    specs += [("Material & composition", cap(p["spec"]) if p.get("spec") else "Confirmed with your sample and quotation"),
              ("Size", p["size"] or "To your specification")]
    if p.get("gsm"): specs.append(("Fabric weight", p["gsm"]))
    if p["techniques"]: specs.append(("Technique", ", ".join(p["techniques"])))
    details = [dict(sm=im["sm"], caption=im["kind"]) for im in p["images"][1:4]]
    tabs = [
        dict(key="details", label="Product details", intro=cap(p["visual"]) + ".",
             bullets=[f"Code {p['ref']}" + (f", {p['size']}" if p["size"] else ""),
                      *( [cap(p["spec"])] if p.get("spec") else [] ),
                      "Suitable for retail, hospitality and private-label programmes"],
             details=details,
             note="Images marked “Styled image” show the product restaged in an interior; “Product photo” and “Design board” are unretouched. Physical samples are available on request."),
        dict(key="custom", label="Customisation", intro="This design is a starting point. We can adapt:",
             bullets=CUSTOMISE[cat["slug"]],
             terms=[("Printing & embroidery", "Logos, motifs or artwork in print or embroidery"),
                    ("Branding", "Woven or printed labels, swing tags, bands"),
                    ("Private label", "Developed and finished under your brand")]),
        dict(key="packaging", label="Packaging & export",
             intro="Packed for export as standard; retail-ready packaging to your specification.",
             terms=[("Standard packing", "Export cartons, packed by design and colourway"),
                    ("Retail packaging", "Bands, swing tags, polybags or boxes to your specification"),
                    ("Price basis", p.get("incoterm") or "Quoted per order"),
                    ("Export", "Documentation and coordination with your forwarder")]),
        dict(key="terms", label="MOQ & lead time",
             intro="Indicative terms. Final figures are confirmed in your quotation.",
             terms=[("Minimum order", p.get("moq") or "Agreed per design and order; ask us for this item"),
                    ("Sampling", "Available in this design or your colourway"),
                    ("Lead time", p.get("leadTime") or "Confirmed with your quotation, once sample and quantities are agreed"),
                    ("Bulk orders", "Produced in our Noida facility and through partner manufacturers, with inspection before packing")]),
    ]
    return specs, tabs


def example_apron():
    """The template demonstration page. Every value is a labelled placeholder; images are illustrative renders."""
    src, out = ROOT / "assets" / "example", SITE / "assets" / "example"
    out.mkdir(parents=True, exist_ok=True)
    order = [("apron_main", "Placeholder image · Lifestyle"), ("apron_back", "Placeholder image · Back view"),
             ("apron_strap", "Placeholder image · Strap & buckle"), ("apron_pocket", "Placeholder image · Pocket"),
             ("apron_fabric", "Placeholder image · Fabric")]
    imgs = []
    for stem, kind in order:
        im = Image.open(src / f"{stem}.png").convert("RGB")
        rec = {"kind": kind, "w": im.width, "h": im.height}
        for tag, edge in (("sm", 720), ("lg", 1600)):
            c = im.copy(); c.thumbnail((edge, edge)); c.save(out / f"{stem}-{tag}.webp", "WEBP", quality=82, method=6)
            rec[tag] = f"/assets/example/{stem}-{tag}.webp"
        imgs.append(rec)
    PH = lambda t: {"text": t, "ph": True}
    p = dict(id="example-cotton-canvas-apron", ref="EX-AP-001", name="Cotton Canvas Apron", category="Apron",
             categorySlug="kitchen-textiles", collection="", collectionName="", example=True, images=imgs,
             summary=PH("A durable apron in natural cotton canvas with a woven pinstripe, for home kitchens, cafés and hospitality, and private-label kitchen ranges."),
             colorChips=[("Natural", "#e8e0d2"), ("Stone", "#bfb3a0"), ("Sage", "#a3ad94"), ("Slate blue", "#7d8ea3"), ("Charcoal", "#3c3d40")])
    specs = [("Product code", PH("EX-AP-001")), ("Category", "Kitchen textiles · Aprons"),
             ("Material & composition", PH("100% cotton canvas")), ("Fabric weight", PH("approx. 280 gsm")),
             ("Size", PH("72 x 64 cm (H x W), adult")), ("Construction", PH("Double-stitched hems, bar-tacked pocket corners, webbing neck strap with brass slider, 90 cm waist ties")),
             ("Use", "Home kitchens, cafés and restaurants, hospitality, retail")]
    tabs = [
        dict(key="details", label="Product details", intro=PH("A versatile canvas apron with an adjustable neck strap and a wide front pocket, made to take daily use and repeated washing."),
             bullets=[PH("Heavyweight cotton canvas with a woven pinstripe"), PH("Adjustable neck strap with brass slider buckle"),
                      PH("Wide divided front pocket"), "Suitable for retail, hospitality and private-label programmes"],
             details=[dict(sm=imgs[2]["sm"], caption="Adjustable neck strap"), dict(sm=imgs[3]["sm"], caption="Front pocket"),
                      dict(sm=imgs[4]["sm"], caption="Cotton canvas")]),
        dict(key="custom", label="Customisation", intro="Adapt the apron to your range:",
             bullets=["Fabric: canvas, twill, chambray or linen blends", "Colours: piece-dyed or yarn-dyed stripes",
                      "Sizes: adult, child, bistro (waist) apron", "Printing: all-over or placement print",
                      "Embroidery: logos and monograms", "Branding: woven labels, swing tags", "Packaging and private label"],
             terms=[("Pocket layout", PH("Single, divided or double pockets")), ("Hardware", PH("Brass, antique brass or none (tie neck)"))]),
        dict(key="packaging", label="Packaging & export", intro="Packed for export as standard; retail-ready packaging to your specification.",
             terms=[("Standard packing", PH("Folded, polybagged individually, 50 per export carton")),
                    ("Retail packaging", "Bands, swing tags, polybags or boxes to your specification"),
                    ("Price basis", PH("FOB Indian port")), ("Export", "Documentation and coordination with your forwarder")]),
        dict(key="terms", label="MOQ & lead time", intro="Indicative terms. Final figures are confirmed in your quotation.",
             terms=[("Minimum order", PH("300 pieces per colour")), ("Sampling", PH("Samples in 10 to 14 days")),
                    ("Lead time", PH("45 to 60 days after sample approval")), ("Bulk orders", PH("Capacity to be confirmed"))]),
    ]
    return p, specs, tabs


def jsonld(p):
    return json.dumps({"@context": "https://schema.org", "@type": "Product", "name": p["name"], "sku": p["ref"],
                       "category": p["category"], "description": cap(p["visual"]),
                       "image": [SITE_URL + i["lg"] for i in p["images"]],
                       "brand": {"@type": "Brand", "name": "Nirvana Overseas"}}, ensure_ascii=False).replace("</", "<\\/")


def main():
    P = load_products()
    by = {p["id"]: p for p in P}
    for p in P:
        p["colorChips"] = [(c, COLORS[c]) for c in p["colors"]]
        p["summary"] = cap(p["visual"]) + "."
    cats = []
    for slug, name, short, lead, hero in CATEGORIES:
        items = [p for p in P if p["categorySlug"] == slug]
        cats.append(dict(slug=slug, name=name, short=short, lead=lead, count=len(items), image=by[hero]["images"][0]["lg"]))
    cat_by = {c["slug"]: c for c in cats}
    # catalogue order: category order, then as in catalog.json
    order = {c["slug"]: i for i, c in enumerate(cats)}
    # within kitchen textiles, lead with aprons/gloves/pot holders, then the towel sets
    P_sorted = sorted(P, key=lambda p: (order[p["categorySlug"]], p["categorySlug"] == "kitchen-textiles" and p["id"][:3] not in ("mf-", "hp-")))

    v = dict(css=short_hash(SITE / "css/style.css"), js=short_hash(SITE / "js/main.js"), data=short_hash(SITE / "data/products.js"),
             motion_css=short_hash(SITE / "css/motion.css"), motion_js=short_hash(SITE / "js/motion.js"))
    nav = [dict(key="home", label="Home", href="/"), dict(key="about", label="About Us", href="/about.html"),
           dict(key="products", label="Products", href="/products.html",
                children=[dict(label=c["name"], href=f"/products.html?cat={c['slug']}") for c in cats] + [dict(label="All products", href="/products.html")]),
           dict(key="capabilities", label="Capabilities", href="/capabilities.html"),
           dict(key="responsibility", label="Responsibility", href="/responsibility.html"),
           dict(key="fabrics", label="Fabrics", href="/fabrics.html"),
           dict(key="resources", label="Resources", href="/resources.html"),
           dict(key="contact", label="Contact", href="/contact.html")]
    base = dict(base_path=BASE, company=COMPANY, nav=nav, categories=cats, v=v, site_url=SITE_URL, year=datetime.date.today().year, total=len(P))
    img = lambda pid, size="lg": by[pid]["images"][0][size]
    pages = []

    def render(tpl, out, active, title, description, path, noindex=False, **ctx):
        html = env.get_template(tpl).render(**base, active=active, title=title, description=description, path=path, noindex=noindex, **ctx)
        html = with_base(html)
        dst = SITE / out; dst.parent.mkdir(parents=True, exist_ok=True); dst.write_text(html)
        if not noindex: pages.append(path)

    render("index.html", "index.html", "home", "Nirvana Overseas | Home textiles developed to your brief, made in India",
           "Cushion covers, kitchen and table linen and bedding, developed, sampled and produced in India for retailers, brands, importers and hospitality groups. Samples and private label on request.",
           "/", hero_img=img("harvest-plaid-set"), about_img=img("cc-2503-13"), quality_img=img("2402-25"),
           capabilities=CAPABILITIES, segments=SEGMENTS,
           featured=[by[i] for i in ["mf-apron", "hp-placemat", "2408-03", "nr-250225-01", "hp-oven-gloves", "mf-tablecloth", "2402-25", "cc-2503-09"]])

    colls = []
    for p in P_sorted:
        if p["collection"] not in [c[0] for c in colls]: colls.append((p["collection"], p["collectionName"]))
    render("products.html", "products.html", "products", "Products | Nirvana Overseas",
           f"Browse {len(P)} home textile designs: cushion covers, aprons, oven gloves, kitchen towels, tablecloths, runners, placemats, napkins and duvet cover sets. Request quotes and samples.",
           "/products.html", products=P_sorted, collections=colls, techniques=sorted({t for p in P for t in p["techniques"]}),
           colors=list(COLORS.items()))

    shutil.rmtree(SITE / "product", ignore_errors=True)
    for p in P:
        cat = cat_by[p["categorySlug"]]
        specs, tabs = pdp_context(p, cat)
        same = [r for r in P_sorted if r["categorySlug"] == p["categorySlug"] and r["id"] != p["id"]]
        related = (sorted(same, key=lambda r: r["collection"] != p["collection"]) or [r for r in P_sorted if r["id"] != p["id"]])[:4]
        rel_title, rel_link = f"More {cat['name'].lower()}", (f"/products.html?cat={cat['slug']}", f"View all {cat['name'].lower()}")
        if p["id"] in SET_PIECES:  # a coordinated range: show every piece in it
            related = [r for r in P_sorted if r["id"].startswith(SET_PIECES[p["id"]])]
            rel_title, rel_link = f"Pieces in this range ({len(related)})", ("/products.html?c=kitchen-table-coordinates", "View all coordinates")
        elif p["id"][:3] in ("mf-", "hp-"):  # a piece: link back to its range first
            rng = by["mushroom-forest-set" if p["id"].startswith("mf-") else "harvest-plaid-set"]
            sibs = [r for r in P_sorted if r["id"][:3] == p["id"][:3] and r["id"] != p["id"]]
            related = [rng] + [r for r in sibs if r["categorySlug"] != p["categorySlug"]][:3]
            rel_title, rel_link = "Complete the range", (f"/product/{rng['id']}.html", "See the full range")
        render("product.html", f"product/{p['id']}.html", "products", f"{p['name']} ({p['ref']}) | Nirvana Overseas",
               f"{cap(p['visual'])}. {p['category']}, code {p['ref']}. Request a quote or sample from Nirvana Overseas.",
               f"/product/{p['id']}.html", p=p, cat=cat, specs=specs, tabs=tabs, related=related, jsonld=jsonld(p),
               rel_title=rel_title, rel_link=rel_link,
               og_image=p["images"][0]["lg"], band_img=img("mushroom-forest-set"))

    ex, specs, tabs = example_apron()
    rel = [p for p in P_sorted if p["categorySlug"] in ("kitchen-textiles", "table-kitchen-sets")][:4]
    render("product.html", f"product/{ex['id']}.html", "products", "Cotton Canvas Apron (template example) | Nirvana Overseas",
           "Product page template example with placeholder content.", f"/product/{ex['id']}.html", noindex=True,
           p=ex, cat=dict(slug="kitchen-textiles", name="Kitchen textiles"), specs=specs, tabs=tabs, related=rel,
           rel_title="More kitchen textiles", rel_link=("/products.html?cat=kitchen-textiles", "View all kitchen textiles"),
           jsonld="", band_img=ex["images"][4]["lg"])

    for tpl, key, title, desc, ctx in [
        ("about.html", "about", "About us | Nirvana Overseas", "Nirvana Overseas: home textiles developed, made and exported from Noida, India since 2016.", dict(img_a=img("2408-01"))),
        ("capabilities.html", "capabilities", "Capabilities | Nirvana Overseas", "Product development, manufacturing and sourcing, customisation, private label, quality control and export coordination for home textiles.", {}),
        ("responsibility.html", "responsibility", "Responsibility | Nirvana Overseas", "Materials, quality process and responsibility at Nirvana Overseas, stated plainly.", {}),
        ("resources.html", "resources", "Resources for buyers | Nirvana Overseas", "Buyer FAQ on MOQ, sampling, lead times and private label, plus how to brief us.", {}),
        ("contact.html", "contact", "Request a quote | Nirvana Overseas", "Request a quote or sample for home textiles, or discuss a custom range with Nirvana Overseas.", dict(buyers=BUYERS)),
    ]:
        render(tpl, tpl, key, title, desc, "/" + tpl, **ctx)

    fabrics = []
    for name, text, rx in FABRICS:
        used = [p for p in P_sorted if re.search(rx, f"{p.get('spec') or ''} {p['visual']}", re.I)]
        fabrics.append(dict(name=name, text=text, used=used[:3], more=max(0, len(used) - 3)))
    render("fabrics.html", "fabrics.html", "fabrics", "Fabrics | Nirvana Overseas",
           "The fabrics behind our products: cotton slub, duck, chambray, handloom cotton, recycled cotton, printed and yarn-dyed bedding cottons.",
           "/fabrics.html", fabrics=fabrics)

    # old URL: collections.html?c=<collection> -> products page with the same filter
    (SITE / "collections.html").write_text("""<!doctype html><html lang="en"><head><meta charset="utf-8"><title>Products | Nirvana Overseas</title>
<meta name="robots" content="noindex"><link rel="canonical" href="%s/products.html">
<script>location.replace("%s/products.html" + location.search + location.hash)</script>
<meta http-equiv="refresh" content="0; url=%s/products.html"></head><body><a href="%s/products.html">Products</a></body></html>
""" % (SITE_URL, BASE, BASE, BASE))

    today = datetime.date.today().isoformat()
    (SITE / "sitemap.xml").write_text('<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'
        + "".join(f"  <url><loc>{SITE_URL}{u}</loc><lastmod>{today}</lastmod></url>\n" for u in pages) + "</urlset>\n")
    (SITE / "robots.txt").write_text(f"User-agent: *\nDisallow: {BASE}/product/example-\nSitemap: {SITE_URL}/sitemap.xml\n")
    print(f"{len(pages)} indexed pages ({len(P)} product pages) + example page; assets v={v}")


if __name__ == "__main__":
    main()
