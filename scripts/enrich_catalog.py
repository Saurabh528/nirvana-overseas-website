"""Merge visual analysis into catalog.json: name, scene, clean spec, web description."""
import json, re, sys
from pathlib import Path
ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "scripts"))
from product_analysis import PRODUCTS

COLL = {"artisan-collection": "Artisan Collection", "signature-cushions-2406": "Signature Embroidered Cushions",
        "woven-tassel-2503": "Handwoven Tassel Cushions", "christmas-2025": "Christmas Collection 2025",
        "bedding-duvet-sets": "Duvet Cover Sets", "kitchen-towels-2402": "Recycled Cotton Kitchen Towels",
        "kitchen-table-coordinates": "Kitchen & Table Coordinates"}
# Non-cushion ranges: category, format (the "product type" filter on the site), size, techniques, spec.
# Specs come from the decks/xlsx; the deck text is one block per slide, so it is written out here.
DUVET_PRINT = "100% cotton 20s x 20s, rotary printed front, solid back; duvet cover 140x200 cm with pillow case 70x90 cm"
DUVET_STRIPE = "100% cotton; front in yarn-dyed pinstripe 2/30s x 10s, solid back in 20s x 20s; duvet cover 140x200 cm with pillow case 70x90 cm"
KT = "Best quality recycled cotton (RC 80/20), 2/20s x 10s, 190 gsm woven; {n} towels per set, each 45x70 cm"
# From the Mushroom Forest design board: print repeat and Pantone TPX colour references.
MF_SPEC = "Print repeat 16 x 16 cm; colours White, Pantone 12-0605 TPX, 19-1241 TPX, 16-0947 TPX and Black; base fabric confirmed with your quotation"
PIECES = {  # id suffix -> category (item type)
    "tablecloth": "Tablecloth", "runner": "Table runner", "placemat": "Placemat", "napkin": "Napkin",
    "cushion": "Cushion cover", "chairpad": "Chair pad", "seat-cushion": "Seat cushion", "box-cushion": "Box cushion",
    "apron": "Apron", "oven-glove": "Oven glove", "oven-gloves": "Oven glove", "double-glove": "Double oven glove",
    "double-mitt": "Double oven glove", "potholder": "Pot holder", "potholders": "Pot holder",
    "kitchen-towel": "Kitchen towel", "kitchen-towels": "Kitchen towel set", "tote": "Tote bag"}
OTHER = {
    "nr-250225-01": ("Duvet cover set", "Duvet set", "140x200 + 70x90 cm", ["Rotary print"], DUVET_PRINT),
    "nr-250225-02": ("Duvet cover set", "Duvet set", "140x200 + 70x90 cm", ["Rotary print"], DUVET_PRINT),
    "nr-250225-03": ("Duvet cover set", "Duvet set", "140x200 + 70x90 cm", ["Yarn-dyed weave"], DUVET_STRIPE),
    "nr-250225-04": ("Duvet cover set", "Duvet set", "140x200 + 70x90 cm", ["Yarn-dyed weave"], DUVET_STRIPE),
    **{f"2402-{n}": ("Kitchen towel set", "Kitchen towels", "45x70 cm", ["Yarn-dyed weave", "Recycled cotton"],
                     KT.format(n=2 if n in (33, 34) else 3)) for n in range(25, 35)},
    "mushroom-forest-set": ("Kitchen & table set", "Kitchen & table set", None, ["Coordinated print"], MF_SPEC),
    "harvest-plaid-set": ("Kitchen & table set", "Kitchen & table set", None, ["Coordinated print"], None),
}
FIX = [(r"C/COVER", "cushion cover"), (r"\bEMB\b", "embroidery"), (r"EMROIDERY", "embroidery"), (r"CHROCIA", "crochet"),
       (r"CONSEALED", "concealed"), (r"WOLLEN", "woollen"), (r"TUFFTING", "tufting"), (r"SEQUENCE", "sequin"),
       (r"\bW ZIPPER", "with zipper"), (r"\s*,\s*", ", "), (r"\s+\.", "."), (r"\s{2,}", " ")]

def clean(t):
    t = re.sub(r"SIZE\s*:.*", "", t, flags=re.I | re.S).replace("\n", " ").strip(" .,")
    t = re.sub(r"Product Name:.*?Composition:\s*", "", t)
    t = re.sub(r"Price FOB.*|MOQ.*|Lead time.*|Cushion \d+x\d+ cm", "", t, flags=re.I | re.S)
    for a, b in FIX: t = re.sub(a, b, t, flags=re.I)
    t = t.strip(" .,")
    return (t[:1].upper() + t[1:].lower()) if t else ""

cat = json.loads((ROOT / "catalog.json").read_text())
for c in cat:
    name, scene, desc = PRODUCTS[c["id"]]
    spec = "; ".join(x for x in (clean(t) for t in c["raw_text"] if not re.search(r"Xmas Collection|I S S U E", t)) if x)
    c.update(name=name, collection_name=COLL[c["collection"]], scene=scene, visual=desc,
             spec=spec or None, composition_confirmed=bool(spec), category="Cushion cover",
             format="Lumbar" if c["size"] and c["size"].startswith(("30x50", "35x60")) else "Square",
             publishable=c["id"] != "dnr2406-34")
    # B2B terms: only from a source document (the towel xlsx). Everything else is "confirmed with your quotation".
    c.update(moq=None, lead_time=None, gsm=None, incoterm=None)
    if c["collection"] == "kitchen-towels-2402":
        c.update(moq="500 sets", lead_time="60 days on board after order confirmation", gsm="190 gsm", incoterm="FOB Mumbai")
    m = re.match(r"(mf|hp)-(.+)", c["id"])
    if m:
        kind = PIECES[m.group(2)]
        c.update(category=kind, format=kind, size=None, composition_confirmed=False,
                 spec=MF_SPEC if m.group(1) == "mf" else None,
                 techniques=["Coordinated print"] if kind not in ("Napkin",) else ["Solid dyed"])
    if c["id"] in OTHER:
        cat_, fmt, size, tech, spec = OTHER[c["id"]]
        c.update(category=cat_, format=fmt, size=size, techniques=tech, spec=spec, composition_confirmed=bool(spec))
    c["description"] = f"{desc[:1].upper()}{desc[1:]}." + (f" Construction: {spec}." if spec else "")
(ROOT / "catalog.json").write_text(json.dumps(cat, indent=2, ensure_ascii=False))
print(len(cat), "enriched; missing composition:", [c["id"] for c in cat if not c["spec"]])
for c in cat[:2] + cat[60:61]: print(json.dumps({k: c[k] for k in ("ref","name","size","spec","description")}, indent=1))
