"""Extract product images + text from the 4 Nirvana PPTs into assets/originals and catalog.json."""
import io, json, re, sys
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
}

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
        pics = [p for p in pictures(slide.shapes)
                if p.image.size != (1600, 480)  # brand logo strip
                and len(p.image.blob) > 60_000]  # skip decorative shapes
        if not pics: continue
        ref = find_ref(ts) or f"{coll}-{i:02d}"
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

(ROOT / "catalog.json").write_text(json.dumps(catalog, indent=2))
print(len(catalog), "products;", sum(len(c["images"]) for c in catalog), "images")
