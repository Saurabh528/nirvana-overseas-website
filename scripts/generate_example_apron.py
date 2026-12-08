"""Placeholder imagery for the example product page (Cotton Canvas Apron).

These are illustrative renders, NOT photos of a Nirvana product. The example page labels them as
placeholders and is kept out of the catalogue, sitemap and search engines. Replace with real
photos of a real sample before using the template for a real apron.
"""
import sys
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, "/Users/saurabhpandey/Documents/pipeline_ITI_60_image_test")
from sunburst_image_client import SunburstImageClient  # noqa: E402

OUT = ROOT / "assets" / "example"
OUT.mkdir(parents=True, exist_ok=True)
APRON = ("a natural undyed cotton canvas bib apron with a single woven charcoal pinstripe band running vertically "
         "down the centre, a wide patch pocket across the front, a natural cotton webbing neck strap with an "
         "antique brass slider buckle and long canvas waist ties")
TAIL = " Soft natural daylight, warm neutral palette, premium European home-textile catalogue photography, no people, no text, no logos."

MAIN = f"Product photograph: {APRON}, hanging from a light oak peg rail against a warm limewashed plaster wall, a folded linen tea towel on the next peg, a small potted rosemary on a wooden stool beside it. The whole apron visible, straight-on." + TAIL
DETAILS = {
    "apron_strap": f"Close-up detail photograph of the same apron as the reference: the brass slider buckle on the cotton webbing neck strap and the top edge of the canvas bib with its stitching, shallow depth of field. Keep the fabric colour, pinstripe and hardware identical." + TAIL,
    "apron_pocket": f"Close-up detail photograph of the same apron as the reference: the front patch pocket with two wooden spoons tucked in, showing the double-stitched hem and bar-tacked pocket corners. Keep the fabric colour and pinstripe identical." + TAIL,
    "apron_fabric": f"Macro photograph of the cotton canvas fabric of the same apron as the reference: a softly draped fold showing the plain canvas weave texture in natural undyed cotton. Keep the colour identical." + TAIL,
    "apron_back": f"Photograph of the same apron as the reference laid flat on a pale linen surface, seen from the back, waist ties extended to the sides, showing the clean finished back and hems. Keep the fabric colour, pinstripe and hardware identical." + TAIL,
}

if __name__ == "__main__":
    c = SunburstImageClient()
    main = OUT / "apron_main.png"
    if not main.exists():
        main.write_bytes(c.generate(MAIN, size="1280x1600", quality="high")["png"]); print("main done", flush=True)
    ref = [(main.name, main.read_bytes())]

    def one(kv):
        name, prompt = kv
        out = OUT / f"{name}.png"
        if not out.exists():
            out.write_bytes(c.generate(prompt, size="1280x1600", quality="high", references=ref)["png"])
        return name

    with ThreadPoolExecutor(4) as ex:
        for n in ex.map(one, DETAILS.items()):
            print(n, "done", flush=True)
