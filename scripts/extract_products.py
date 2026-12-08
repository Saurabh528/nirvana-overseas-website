"""Extract product images + text from the Nirvana PPTs (and design mockups) into assets/originals and catalog.json."""
import hashlib, io, json, re, sys
from PIL import Image, ImageOps
from pathlib import Path
from pptx import Presentation
from pptx.enum.shapes import MSO_SHAPE_TYPE

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "assets" / "originals"
DECKS = {
    "Nirvana New Collections.pptx": "artisan-collection",
    "Nirvana New Cushion Collections.pptx": "signature-cushions-2406",
    "Nirvana New cushion PPT.pptx": "woven-tassel-2503",
    "X mas Collection by Nirvana Overseas.pptx": "christmas-2025",
    "Duvet cover + Pillow case PPT - Nirvana Overseas.pptx": "bedding-duvet-sets",
    "Best quality RC cotton woven Kitchen Towels PPT.pptx": "kitchen-towels-2402",
}
# The towel deck repeats "CFKT-2402-02 A" on every slide; the real design numbers are in
# "Best quality RC cotton woven k towels.xlsx" (same photos, matched by eye, in slide order).
REF_BY_SLIDE = {"kitchen-towels-2402": ["2402-25", "2402-26", "2402-27", "2402-28", "2402-29",
                                        "2402-30", "2402-31", "2402-32", "2402-34", "2402-33"]}
# Coordinated design mockups (flat artwork boards, no deck): (id, ref, collection, files in mockups/)
MOCKUPS = [("mushroom-forest-set", "SET-MUSHROOM", "kitchen-table-coordinates", ["mushroom-table.jpeg", "mushroom-kitchen.jpeg"]),
           ("harvest-plaid-set", "SET-PLAID", "kitchen-table-coordinates", ["harvest-plaid.jpeg"])]

def pictures(shapes):
    for s in shapes:
        if s.shape_type == MSO_SHAPE_TYPE.PICTURE:
            yield s
        elif s.shape_type == MSO_SHAPE_TYPE.GROUP:
            yield from pictures(s.shapes)

def texts(shapes):
    out = []
    for s in shapes:
        if s.has_text_frame and s.text_frame.text.strip():
            out.append(s.text_frame.text.strip())
    return out

def find_ref(ts):
    for t in ts:
        m = re.search(r"Ref\.?\s*#\.?\s*:\s*([A-Z]+)\s*[-–]\s*([0-9.]+)", t, re.I)
        if m: return f"{m.group(1)}-{m.group(2).rstrip('.')}"
        m = re.search(r"Ref\.?\s*-?\s*([A-Z0-9][A-Z0-9.\-]+)", t, re.I)
        if m: return m.group(1).rstrip(".")
        m = re.fullmatch(r"(CC-\d{4}-\d+)", t)
        if m: return m.group(1)
    return None

def find_size(ts):
    for t in ts:
        m = re.search(r"(\d{2})\s*[xX]\s*(\d{2})\s*cm", t, re.I)
        if m: return f"{m.group(1)}x{m.group(2)} cm"
    return None

catalog = []
for deck, coll in DECKS.items():
    prs = Presentation(ROOT / deck)
    for i, slide in enumerate(prs.slides, 1):
        ts = texts(slide.shapes)
        seen, pics = set(), []
        for p in pictures(slide.shapes):
            h = hashlib.md5(p.image.blob).hexdigest()
            if (p.image.size != (1600, 480)  # brand logo strip
                    and len(p.image.blob) > 60_000  # skip decorative shapes
                    and h not in seen):  # same photo pasted several times
                seen.add(h); pics.append(p)
        if not pics: continue
        ref = (REF_BY_SLIDE[coll][i - 1] if coll in REF_BY_SLIDE else find_ref(ts)) or f"{coll}-{i:02d}"
        slug = re.sub(r"[^A-Za-z0-9]+", "-", ref).strip("-").lower()
        d = OUT / coll; d.mkdir(parents=True, exist_ok=True)
        files = []
        for j, p in enumerate(pics):
            name = f"{slug}.jpg" if len(pics) == 1 else f"{slug}_{chr(97+j)}.jpg"
            im = ImageOps.exif_transpose(Image.open(io.BytesIO(p.image.blob))).convert("RGB")
            W, H = im.size  # apply the slide's crop, then its clockwise rotation
            im = im.crop((round(W*p.crop_left), round(H*p.crop_top),
                          round(W*(1-p.crop_right)), round(H*(1-p.crop_bottom))))
            if p.rotation:
                im = im.rotate(-p.rotation, expand=True)
            im.save(d / name, quality=95)
            files.append(str((d / name).relative_to(ROOT)))
        desc = [t for t in ts if not re.match(r"^(CUSHION )?Ref", t, re.I) and not re.fullmatch(r"CC-\d{4}-\d+", t)]
        catalog.append({"id": slug, "ref": ref, "collection": coll, "deck": deck, "slide": i,
                        "size": find_size(ts), "raw_text": desc, "images": files})

# Individual pieces cut from the design boards: (id, ref, board, crop box in board pixels)
MF, HP = "mushroom-table.jpeg", "harvest-plaid.jpeg"
MK = "mushroom-kitchen.jpeg"
MOCKUP_ITEMS = [
    ("mf-tablecloth", "MF-TC", MF, (18, 40, 458, 532)), ("mf-runner", "MF-TR", MF, (70, 625, 908, 890)),
    ("mf-placemat", "MF-PM", MF, (708, 378, 1035, 608)), ("mf-napkin", "MF-NP", MF, (1038, 655, 1252, 872)),
    ("mf-cushion", "MF-CC", MF, (535, 55, 815, 330)), ("mf-chairpad", "MF-CP", MF, (898, 34, 1185, 335)),
    ("mf-apron", "MF-AP", MK, (14, 50, 402, 748)), ("mf-oven-glove", "MF-OG", MK, (458, 55, 588, 288)),
    ("mf-double-glove", "MF-DG", MK, (583, 328, 792, 545)), ("mf-potholder", "MF-PH", MK, (645, 112, 798, 275)),
    ("mf-kitchen-towel", "MF-KT", MK, (905, 55, 1225, 502)), ("mf-tote", "MF-TB", MK, (965, 582, 1212, 868)),
    ("hp-tablecloth", "HP-TC", HP, (1152, 26, 1582, 505)), ("hp-runner", "HP-TR", HP, (920, 518, 1250, 922)),
    ("hp-placemat", "HP-PM", HP, (1318, 600, 1582, 810)), ("hp-napkin", "HP-NP", HP, (700, 712, 874, 868)),
    ("hp-cushion", "HP-CC", HP, (662, 62, 868, 262)), ("hp-chairpad", "HP-CP", HP, (912, 38, 1082, 232)),
    ("hp-seat-cushion", "HP-SC", HP, (625, 355, 835, 592)), ("hp-box-cushion", "HP-BC", HP, (874, 276, 1118, 448)),
    ("hp-apron", "HP-AP", HP, (0, 362, 262, 904)), ("hp-oven-gloves", "HP-OG", HP, (318, 352, 552, 518)),
    ("hp-double-mitt", "HP-DM", HP, (382, 712, 552, 884)), ("hp-potholders", "HP-PH", HP, (318, 548, 562, 684)),
    ("hp-kitchen-towels", "HP-KT", HP, (18, 38, 628, 312)),
]
for pid, ref, board, box in MOCKUP_ITEMS:
    d = OUT / "kitchen-table-coordinates"; d.mkdir(parents=True, exist_ok=True)
    im = Image.open(ROOT / "mockups" / board).convert("RGB").crop(box)
    pad = max(im.size) // 10  # breathing room on a white ground, like the boards
    canvas = Image.new("RGB", (im.width + 2 * pad, im.height + 2 * pad), "white"); canvas.paste(im, (pad, pad))
    canvas.save(d / f"{pid}.jpg", quality=95)
    catalog.append({"id": pid, "ref": ref, "collection": "kitchen-table-coordinates", "deck": None, "slide": None,
                    "size": None, "raw_text": [], "images": [str((d / f"{pid}.jpg").relative_to(ROOT))]})

for pid, ref, coll, names in MOCKUPS:
    d = OUT / coll; d.mkdir(parents=True, exist_ok=True)
    files = []
    for j, n in enumerate(names):
        dst = d / (f"{pid}.jpg" if len(names) == 1 else f"{pid}_{chr(97+j)}.jpg")
        Image.open(ROOT / "mockups" / n).convert("RGB").save(dst, quality=95)
        files.append(str(dst.relative_to(ROOT)))
    catalog.append({"id": pid, "ref": ref, "collection": coll, "deck": None, "slide": None,
                    "size": None, "raw_text": [], "images": files})

(ROOT / "catalog.json").write_text(json.dumps(catalog, indent=2))
print(len(catalog), "products;", sum(len(c["images"]) for c in catalog), "images")
