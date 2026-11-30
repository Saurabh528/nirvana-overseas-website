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


def jobs(ids):
    cat = {c["id"]: c for c in json.loads((ROOT / "catalog.json").read_text())}
    for pid in ids or cat:
        c = cat[pid]
        name, scene, desc = PRODUCTS[pid]
        for img in c["images"]:
            stem = Path(img).stem
            if stem.endswith("_c") and pid == "2503-cc03":
                continue  # back-of-cushion detail shot: keep as-is
            yield pid, img, OUT / c["collection"] / f"{stem}.png", PROMPT.format(desc=desc, scene=SCENES[scene])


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
