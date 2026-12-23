"""路人「擔心」立繪：透明 PNG 裁邊、縮成高 1040 的 WebP。原圖不進 repo（見 .gitignore）。用法：python3 tools/import_people.py"""
import pathlib
from PIL import Image
A = pathlib.Path(__file__).parent.parent / 'assets'
MAP = {'fb2b1e8b': 'by_blue_worry', 'f2fa8fea': 'by_green_worry', '5fe0b5ee': 'by_red_worry'}
H = 1040
for src, name in MAP.items():
    im = Image.open(A / f'Gemini_Generated_Image_{src}.png').convert('RGBA')
    im = im.crop(im.getchannel('A').point(lambda a: 255 if a > 127 else 0).getbbox())
    im = im.resize((round(im.width * H / im.height), H), Image.LANCZOS)
    im.save(A / f'{name}.webp', 'WEBP', quality=88)
    print(name, im.size, (A / f'{name}.webp').stat().st_size // 1024, 'KB')
