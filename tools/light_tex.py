"""폰용 가벼운 그림을 public/m/tex에 만든다(가로세로 절반, 최소 512). python tools/light_tex.py"""
import os
os.environ['OPENCV_IO_ENABLE_OPENEXR'] = '1'
from pathlib import Path
import cv2
from PIL import Image
src = Path(__file__).parent.parent / 'public/tex'; out = src.parent / 'm/tex'; out.mkdir(parents=True, exist_ok=True); a = b = 0
for f in sorted(src.glob('*.webp')):
    i = Image.open(f); n = max(512, i.width // 2); q = 88 if f.stem.endswith(('_n', 'nor_gl')) else 80
    i.resize((n, n), Image.LANCZOS).save(out / f.name, quality=q, method=6, exact=True); a += f.stat().st_size; b += (out / f.name).stat().st_size
f = src / 'env.hdr'; h = cv2.imdecode(__import__('numpy').fromfile(f, 'uint8'), cv2.IMREAD_UNCHANGED); print('env', h.shape)
k = cv2.imencode('.hdr', cv2.resize(h, (512, 256), interpolation=cv2.INTER_AREA))[1]; k.tofile(out / 'env.hdr'); print('그림', a // 1024, '->', b // 1024, 'KB, 하늘', f.stat().st_size // 1024, '->', len(k) // 1024, 'KB')
