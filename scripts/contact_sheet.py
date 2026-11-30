import json, sys
from pathlib import Path
from PIL import Image, ImageDraw, ImageOps
ROOT = Path(__file__).resolve().parent.parent
out_dir = Path(sys.argv[1]); out_dir.mkdir(parents=True, exist_ok=True)
cat = json.loads((ROOT / "catalog.json").read_text())
items = [(c["id"], im) for c in cat for im in c["images"]]
T, COLS, PER = 300, 4, 12
for n in range(0, len(items), PER):
    chunk = items[n:n+PER]; rows = (len(chunk)+COLS-1)//COLS
    sheet = Image.new("RGB", (COLS*T, rows*(T+22)), "white"); d = ImageDraw.Draw(sheet)
    for k, (pid, path) in enumerate(chunk):
        im = ImageOps.exif_transpose(Image.open(ROOT/path)).convert("RGB"); im.thumbnail((T, T))
        x, y = (k % COLS)*T, (k//COLS)*(T+22)
        sheet.paste(im, (x+(T-im.width)//2, y+(T-im.height)//2))
        d.text((x+4, y+T+4), Path(path).stem, fill="black")
    sheet.save(out_dir/f"sheet_{n//PER:02d}.jpg", quality=85)
print("done", (len(items)+PER-1)//PER)
