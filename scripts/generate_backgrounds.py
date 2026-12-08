"""Restage each product photo in a mood-matched interior using gpt-image-2.5-sunburst (images/edits).

Usage:
  python scripts/generate_backgrounds.py                 # all products, skip ones already done
  python scripts/generate_backgrounds.py 2408-01 cc-2503-09 --quality high --force
"""
import argparse, json, sys, time
from concurrent.futures import ThreadPoolExecutor, as_completed
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, "/Users/saurabhpandey/Documents/pipeline_ITI_60_image_test")
sys.path.insert(0, str(ROOT / "scripts"))
from sunburst_image_client import SunburstImageClient  # noqa: E402
from product_analysis import PRODUCTS, SCENES  # noqa: E402

OUT = ROOT / "assets" / "styled"
SIZE = "1280x1600"  # 4:5 portrait, standard premium e-commerce card

PROMPT = """Professional interior lifestyle photograph for a premium home-textile brand catalogue.

THE PRODUCT (from the reference photo): {desc}.
Keep this exact cushion: identical shape, proportions, colours, pattern, embroidery, stitches, beads, tassels, trims and any lettering. Do not redesign, simplify, recolour or add anything to it. Only remove the original backdrop (floor/cloth/studio) and restage it.

SCENE: Place the cushion as the clear hero, front and centre, sharp focus, resting naturally on {scene}. FRAMING: the ENTIRE cushion must be visible with generous breathing room on all four sides: never crop or cut off any edge, corner, tassel or trim. The cushion fills about half of the frame width. Shallow depth of field: the room behind is softly blurred so the textile detail stands out. Natural soft lighting with gentle realistic shadows and the cushion's fabric texture clearly visible. Editorial styling like a high-end interiors magazine. No other cushions competing in the foreground, no people, no text, no logos, no watermark."""

KEEP = """Keep the textile exactly as in the reference photo: identical print or weave, pattern scale, stripe and check widths, colours and finishing. Do not redesign, simplify, recolour or add motifs."""
TAIL = """Natural soft lighting with gentle realistic shadows and the fabric texture clearly visible. Editorial styling like a high-end interiors magazine. No people, no text, no logos, no watermark, no date stamp."""

PROMPTS = {
    "Duvet cover set": """Professional bedroom lifestyle photograph for a premium home-textile brand catalogue.

THE PRODUCT (from the reference photo, shown laid flat on a work table): {desc}.
""" + KEEP + """ Show it as real bedding: the duvet cover on a duvet, smoothly dressed on a made bed with the top edge turned back slightly, and the matching pillow case on a plump pillow at the head of the bed. Only this one pillow case design on the bed, no other patterned bedding.

SCENE: {scene}. FRAMING: three-quarter view of the bed from the foot corner, the whole duvet top and the pillow visible, bed filling about two thirds of the frame. """ + TAIL,
    "Kitchen towel set": """Professional kitchen lifestyle photograph for a premium home-textile brand catalogue.

THE PRODUCT (from the reference photo): {desc}.
""" + KEEP + """ Show every towel in the set (exactly the same number of towels as in the reference and no other textiles anywhere in the frame), neatly folded and fanned out in a slightly overlapping stack so each design is visible, as in the reference arrangement. Remove the dark table backdrop.

SCENE: the towels rest as the clear hero, front and centre, sharp focus, on {scene}. FRAMING: the whole stack visible with breathing room on all sides, filling about half of the frame width. Shallow depth of field so the woven texture stands out. """ + TAIL,
    "Kitchen & table set": """Professional lifestyle photograph for a premium home-textile brand catalogue.

THE PRODUCT (from the reference design board): {desc}.
The reference is a flat design board showing each piece of one coordinated range. Recreate the pieces as real, finished sewn textiles in one styled room. Keep the artwork exactly: identical motifs, pattern scale, colours and the solid accent colour used for pockets, trims, ties and reverse sides. Do not invent new motifs.

SCENE: {scene}. {arrange} Show only pieces that appear on the board, and give each piece the same print-or-solid treatment as on the board: if the board shows the runner and placemats in the print, they are in the print (with the solid only as the underlay or trim shown), never plain solid. Napkins are solid where the board shows them solid. """ + TAIL,
}
PIECE = """Professional lifestyle product photograph for a premium home-textile brand catalogue.

THE PRODUCT (from the reference, a flat digital design mockup): {desc}.
Recreate it as a real, finished sewn textile with natural fabric texture, seams and drape. Keep the artwork exactly: identical motifs, pattern scale, stripe and check widths, colours, and the solid accent colour for trims, ties, pockets and reverses. Do not invent motifs. Show only this product as the textile hero; no other patterned textiles in the frame.

SCENE: {show}, in {scene}. FRAMING: the whole product visible with breathing room, sharp focus on the textile, softly blurred background. """ + TAIL
SHOW = {
    "Tablecloth": "the tablecloth covering a wooden dining table, falling naturally over the corner, simply laid with white plates and glasses",
    "Table runner": "the runner laid down the centre of a bare wooden dining table, over the solid underlay if one is shown, with a small vase and candles",
    "Placemat": "two place settings on a bare wooden table, each with the placemat layered as in the reference, a white plate and simple cutlery",
    "Napkin": "the napkin folded neatly on a white plate on a bare wooden table, with simple cutlery",
    "Cushion cover": "the cushion on a wooden bench",
    "Chair pad": "the chair pad tied with its ties onto the seat of a wooden dining chair",
    "Seat cushion": "the seat cushion tied with its ties onto the seat of a wooden dining chair",
    "Box cushion": "the box cushion on a wooden window seat",
    "Apron": "the apron hanging from a wooden peg against a plain wall, fully visible",
    "Oven glove": "the oven glove(s) as in the reference lying on a wooden worktop beside the hob",
    "Double oven glove": "the double oven glove laid on a wooden worktop beside the hob",
    "Pot holder": "the pot holder(s) as in the reference on a wooden worktop next to a cast-iron pan",
    "Kitchen towel": "the kitchen towel hanging over the rail of a range oven",
    "Kitchen towel set": "the towels in the reference (exactly that number) folded and fanned on a wooden worktop",
    "Tote bag": "the tote bag hanging from the back of a wooden chair, with a few vegetables peeking out",
}
ARRANGE = {
    "table": "Dress the dining table with the tablecloth, the runner down the centre, placemats with folded napkins and simple white plates; tie the chair pad to a chair and place the cushion on a bench. In the softly blurred background, a kitchen corner with the apron on a hook and the oven glove, potholder and a kitchen towel near the hob. FRAMING: wide, the dressed table as the hero in sharp focus.",
    "kitchen": "The apron hangs on a hook against the wall, the oven glove, double oven glove and potholder lie on the worktop beside a dish of roasted vegetables, a kitchen towel hangs over the oven rail and the tote bag sits on a stool. FRAMING: wide, all pieces visible and in focus, the apron as the hero.",
}


def jobs(ids):
    cat = {c["id"]: c for c in json.loads((ROOT / "catalog.json").read_text())}
    for pid in ids or cat:
        c = cat[pid]
        name, scene, desc = PRODUCTS[pid]
        prompt = PROMPTS.get(c.get("category"), PROMPT)
        if c.get("category") in SHOW:  # an individual piece cut from a design board
            src = c["images"][0]
            yield pid, src, OUT / c["collection"] / f"{Path(src).stem}.png", PIECE.format(desc=desc, show=SHOW[c["category"]], scene=SCENES[scene])
            continue
        for img in c["images"]:
            stem = Path(img).stem
            if stem.endswith("_c") and pid in ("2503-cc03", "nr-250225-01", "nr-250225-02", "nr-250225-03", "nr-250225-04"):
                continue  # back/fabric detail shot: keep as-is
            if stem.endswith("_b") and pid.startswith("nr-250225"):
                continue  # second flat-lay of the same set: keep as a real photo
            sc, arrange = SCENES[scene], ARRANGE["table"]
            if stem == "mushroom-forest-set_b":  # the kitchen board: apron, gloves, towel, tote
                sc, arrange = SCENES["kitchen_farmhouse"], ARRANGE["kitchen"]
            yield pid, img, OUT / c["collection"] / f"{stem}.png", prompt.format(desc=desc, scene=sc, arrange=arrange)


def run(job, client, quality):
    pid, img, out, prompt = job
    src = ROOT / img
    t = time.time()
    res = client.generate(prompt, size=SIZE, quality=quality, references=[(src.name, src.read_bytes())])
    out.parent.mkdir(parents=True, exist_ok=True)
    out.write_bytes(res["png"])
    out.with_suffix(".prompt.txt").write_text(prompt)
    return f"{pid} -> {out.relative_to(ROOT)} ({time.time()-t:.0f}s)"


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("ids", nargs="*")
    ap.add_argument("--quality", default="high", choices=["medium", "high"])
    ap.add_argument("--workers", type=int, default=4)
    ap.add_argument("--force", action="store_true")
    a = ap.parse_args()
    todo = [j for j in jobs(a.ids) if a.force or not j[2].exists()]
    print(f"{len(todo)} images to generate", flush=True)
    client = SunburstImageClient()
    failed = []
    with ThreadPoolExecutor(a.workers) as ex:
        futs = {ex.submit(run, j, client, a.quality): j for j in todo}
        for f in as_completed(futs):
            try:
                print(f.result(), flush=True)
            except Exception as e:
                failed.append(futs[f][0]); print(f"FAIL {futs[f][0]}: {e}", flush=True)
    print("failed:", failed)


if __name__ == "__main__":
    main()
