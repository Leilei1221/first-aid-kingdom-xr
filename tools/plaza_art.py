"""廣場立牌：從急救王國第三章的圖剪下攤位、花盆，放大兩倍；公告板、魚攤、船原本就是去背圖。只讀原遊戲的檔案，不修改。
用法：python3 tools/plaza_art.py [first-aid-kingdom 專案路徑]"""
import pathlib, sys
from PIL import Image, ImageDraw, ImageFilter
ROOT = pathlib.Path(__file__).resolve().parent.parent
SRC = pathlib.Path(sys.argv[1] if len(sys.argv) > 1 else ROOT.parent / 'first-aid-kingdom') / 'chapters/ch3/assets'
OUT = ROOT / 'assets'
def save(im, name):
    im.save(OUT / f'{name}.webp', 'WEBP', quality=88); print(name, im.size, (OUT / f'{name}.webp').stat().st_size // 1024, 'KB')
def up(im, k=2):  # 放大並稍微銳化，邊緣乾淨
    a = im.getchannel('A').resize((im.width * k, im.height * k), Image.LANCZOS)
    c = im.convert('RGB').resize(a.size, Image.LANCZOS).filter(ImageFilter.UnsharpMask(2.2, 90, 2)); c.putalpha(a); return c
def cut(img, pts, name, k=2):
    S = 4; m = Image.new('L', (img.width * S, img.height * S), 0); ImageDraw.Draw(m).polygon([(x * S, y * S) for x, y in pts], fill=255)
    m = m.resize(img.size, Image.LANCZOS); o = img.convert('RGBA'); o.putalpha(m); save(up(o.crop(m.getbbox()), k), name)
M = Image.open(SRC / 'ch3_market.webp').convert('RGB')
L = lambda pts, ox=0: [(ox + x / 2, y / 2) for x, y in pts]
cut(M, L([(782,470),(900,424),(1062,318),(1062,264),(1098,262),(1106,294),(1452,296),(1470,284),(1480,306),(1630,384),(1630,430),(1598,452),(1598,636),(1602,690),(1594,732),(1562,740),(1520,742),(1478,745),(1462,764),(1336,772),(1330,792),(1218,792),(1188,786),(1146,782),(1140,800),(1062,796),(1056,778),(1012,768),(952,756),(858,744),(842,684),(880,664),(888,560),(872,548),(872,480)]), 'pl_fruit')
cut(M, L([(278,410),(300,398),(400,376),(520,320),(730,350),(768,400),(905,396),(904,290),(928,290),(932,386),(1000,394),(1088,412),(1088,300),(1052,262),(1036,130),(1072,62),(1112,24),(1160,64),(1188,126),(1168,250),(1132,300),(1132,420),(1204,458),(1206,582),(1196,600),(1204,640),(1190,738),(1160,760),(1158,878),(1100,884),(1040,862),(1036,952),(960,966),(832,936),(778,936),(640,898),(562,896),(540,852),(462,822),(392,806),(320,786),(236,744),(222,640),(250,590),(282,566),(272,486)], 836), 'pl_pottery')
cut(M, [(1352,832),(1360,806),(1392,794),(1430,796),(1458,808),(1470,830),(1464,850),(1462,890),(1450,920),(1412,934),(1376,928),(1362,900),(1356,862)], 'pl_pot2', 3)
save(up(Image.open(SRC / 'ch3_fish_stall.webp').convert('RGBA')), 'pl_fish')
b = Image.open(SRC / 'ch3_hb_board.webp').convert('RGBA'); w = Image.new('RGBA', b.size, (0, 0, 0, 0)); ImageDraw.Draw(w).rectangle([150, 135, 270, 260], fill=(120, 176, 190, 255)); w.alpha_composite(b); save(up(w), 'pl_board')  # 補地圖中間的破洞
s = Image.open(SRC / 'ch3_ship_au.webp').convert('RGBA'); k = s.width / 395; a = s.getchannel('A'); ImageDraw.Draw(a).polygon([(x * k, y * k) for x, y in [(228,0),(300,0),(300,62),(258,66),(232,44)]], fill=0); s.putalpha(a); save(up(s), 'pl_ship')
