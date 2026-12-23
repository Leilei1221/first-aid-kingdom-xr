"""把 tools/paint.js 畫的圖存成 assets/pz_*.webp。先在專案根目錄 python3 -m http.server 8790，再 python3 tools/paint.py [圖名 ...]（不寫就全部）"""
import base64, pathlib, sys
from playwright.sync_api import sync_playwright
A = pathlib.Path(__file__).resolve().parent.parent / 'assets'
with sync_playwright() as p:
    b = p.chromium.launch(args=['--disable-gpu', '--disable-accelerated-2d-canvas']); pg = b.new_page(); pg.on('pageerror', lambda e: print('錯誤', e))
    pg.goto('http://localhost:8790/README.md')
    for n in sys.argv[1:] or pg.evaluate("import('/tools/paint.js').then(m=>Object.keys(m.ART))"):
        d = pg.evaluate("n=>import('/tools/paint.js?'+Date.now()).then(m=>{const [f,q]=m.ART[n];return f().toDataURL('image/webp',q)})", n)
        f = A / f'pz_{n}.webp'; f.write_bytes(base64.b64decode(d.split(',')[1])); print(n, f.stat().st_size // 1024, 'KB')
    b.close()
