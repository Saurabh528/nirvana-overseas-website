import sys
from pptx import Presentation
from pptx.util import Emu
from pptx.enum.shapes import MSO_SHAPE_TYPE

def walk(shapes, depth=0):
    for s in shapes:
        kind = s.shape_type
        info = f"{'  '*depth}- {kind} name={s.name!r} pos=({Emu(s.left or 0).inches:.1f},{Emu(s.top or 0).inches:.1f}) size=({Emu(s.width or 0).inches:.1f}x{Emu(s.height or 0).inches:.1f})"
        if kind == MSO_SHAPE_TYPE.PICTURE:
            info += f" img={s.image.filename} {s.image.size} {len(s.image.blob)//1024}KB"
        if s.has_text_frame and s.text_frame.text.strip():
            info += f" TEXT={s.text_frame.text.strip()!r}"
        print(info)
        if kind == MSO_SHAPE_TYPE.GROUP:
            walk(s.shapes, depth+1)

for path in sys.argv[1:]:
    p = Presentation(path)
    print(f"\n######## {path}  slides={len(p.slides)}")
    for i, sl in enumerate(p.slides, 1):
        print(f"--- slide {i}")
        walk(sl.shapes)
