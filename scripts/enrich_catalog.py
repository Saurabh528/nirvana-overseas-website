"""Merge visual analysis into catalog.json: name, scene, clean spec, web description."""
import json, re, sys
from pathlib import Path
ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "scripts"))
from product_analysis import PRODUCTS

COLL = {"artisan-collection": "Artisan Collection", "signature-cushions-2406": "Signature Embroidered Cushions",
        "woven-tassel-2503": "Handwoven Tassel Cushions", "christmas-2025": "Christmas Collection 2025"}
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
    c["description"] = f"{desc[:1].upper()}{desc[1:]}." + (f" Construction: {spec}." if spec else "")
(ROOT / "catalog.json").write_text(json.dumps(cat, indent=2, ensure_ascii=False))
print(len(cat), "enriched; missing composition:", [c["id"] for c in cat if not c["spec"]])
for c in cat[:2] + cat[60:61]: print(json.dumps({k: c[k] for k in ("ref","name","size","spec","description")}, indent=1))
