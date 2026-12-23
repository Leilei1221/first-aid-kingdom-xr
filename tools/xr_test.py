"""模擬 Quest 3 走完整個流程，再用滑鼠走一次。
用法：先在專案根目錄 python3 -m http.server 8790，再 python3 -u tools/xr_test.py [截圖資料夾] [xr|vr|wall|pc|plaza]（不寫就全部跑，可同時各跑一段）"""
import os, sys, pathlib
from playwright.sync_api import sync_playwright
OUT = pathlib.Path(sys.argv[1] if len(sys.argv) > 1 else 'shots'); OUT.mkdir(exist_ok=True)
URL = os.environ.get('XR_URL', 'http://localhost:8790/') + 'index.html#debug'
IWER = (pathlib.Path(__file__).parent / 'vendor/iwer.min.js').read_text()
SETUP = IWER + """
;window.dev=new IWER.XRDevice(IWER.metaQuest3,{stereoEnabled:false});dev.installRuntime({forceInstall:true});dev.position.set(0,1.6,0);
"""
HELP = """()=>{const T=__xr.THREE;
window.aimAt=(from,to)=>{const m=new T.Matrix4().lookAt(new T.Vector3(...from),new T.Vector3(...to),new T.Vector3(0,1,0)),q=new T.Quaternion().setFromRotationMatrix(m),c=dev.controllers.right;c.position.set(...from);c.quaternion.set(q.x,q.y,q.z,q.w);};
window.look=(from,to)=>{const m=new T.Matrix4().lookAt(new T.Vector3(...from),new T.Vector3(...to),new T.Vector3(0,1,0)),q=new T.Quaternion().setFromRotationMatrix(m);dev.position.set(...from);dev.quaternion.set(q.x,q.y,q.z,q.w);};
window.trig=v=>dev.controllers.right.updateButtonValue('trigger',v);
window.wpos=o=>o.getWorldPosition(new T.Vector3()).toArray();
window.bpos=(x,y,z)=>__xr.body.g.localToWorld(new T.Vector3(x,y,z)).toArray();
window.tpos=w=>__xr.body.g.localToWorld(__xr.padCenter(__xr.body.targets[w])).toArray();}"""
MODE = sys.argv[2] if len(sys.argv) > 2 else 'all'
n = 0
ERR = []
def ok(name, cond, extra=''):
    global n
    print(('通過 ' if cond else '失敗 ') + name, extra)
    if not cond and ERR: print('程式錯誤：', ERR[:3])
    if not cond: raise SystemExit(1)
    n += 1
def run(p, args):
    b = p.chromium.launch(args=['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'])
    errs = ERR
    def page(xr):
        pg = b.new_page(viewport={'width': 1100, 'height': 700})
        pg.on('pageerror', lambda e: errs.append(str(e)))
        pg.on('console', lambda m: errs.append(m.text) if m.type == 'error' else None)
        if xr: pg.add_init_script(SETUP)
        pg.goto(URL); pg.wait_for_selector('body[data-ready]'); return pg
    step = lambda pg: pg.evaluate('__xr.step')
    def until(pg, s): pg.wait_for_function(f"__xr.step==='{s}'", timeout=15000)

    for V in ('room', 'plaza'):
        if MODE not in ('all', {'room': 'xr', 'plaza': 'vr'}[V]): continue
        # ---- 眼鏡 ----
        pg = page(True); ok('偵測到眼鏡', pg.is_enabled('#xr')); pg.check('#pPlaza' if V == 'plaza' else '#pRoom'); pg.click('#xr')
        pg.evaluate(HELP); pg.wait_for_timeout(500); ok('進入放置步驟', step(pg) == 'place')
        W = lambda ms=400: pg.wait_for_timeout(ms)
        def click(): pg.evaluate('trig(1)'); W(250); pg.evaluate('trig(0)'); W(250)
        pg.evaluate('look([0,1.6,0],[0,.2,-1.5]);aimAt([.2,1.1,-.2],[0,0,-1.5])'); W(); pg.screenshot(path=OUT/f'{V}_xr1_place.png')
        click(); ok('放好傷者', step(pg) == 'find'); W(1200); pg.evaluate('look([.3,1.6,.6],bpos(-1,.9,0))'); W(900); pg.screenshot(path=OUT/f'{V}_xr1b_port.png')
        ok('港口場景出現', pg.evaluate('__xr.port.g.visible')); print('   每格繪製次數', pg.evaluate('__xr.renderer.info.render.calls'), '三角形', pg.evaluate('__xr.renderer.info.render.triangles'))
        ok('模式正確', pg.evaluate('__xr.renderer.xr.getSession().environmentBlendMode') == ('opaque' if V == 'plaza' else 'alpha-blend'), pg.evaluate('__xr.renderer.xr.getSession().environmentBlendMode'))
        c = pg.evaluate('wpos(__xr.cab.g)'); ok('AED 在玩家背後', c[2] > 1, c)
        pg.evaluate('look([0,1.6,0],wpos(__xr.cab.g))'); until(pg, 'open'); W(700); pg.screenshot(path=OUT/f'{V}_xr2_cabinet.png')
        pg.evaluate('aimAt([.2,1.2,.3],wpos(__xr.cab.doorHit))'); W(); click(); until(pg, 'take'); W(); pg.screenshot(path=OUT/f'{V}_xr3_open.png')
        pg.evaluate('aimAt([.2,1.2,.5],wpos(__xr.aed.hit))'); W(); pg.evaluate('trig(1)'); W(700); ok('拿起 AED', pg.evaluate('__xr.aed.g.parent===__xr.scene'))
        pg.evaluate('trig(0)'); W(600); ok('放太遠不會過關', step(pg) == 'take')
        pg.evaluate('aimAt([.2,1,.6],wpos(__xr.aed.hit))'); W(); pg.evaluate('trig(1)'); W(600)
        pg.evaluate('look(bpos(1,1.1,-.3),bpos(0,.1,-.35));aimAt(bpos(.8,.5,-.4),bpos(.6,.1,-.5))'); W(700); pg.evaluate('trig(0)'); until(pg, 'power'); W(); pg.screenshot(path=OUT/f'{V}_xr4_aed.png')
        pg.evaluate('aimAt(bpos(.85,.6,-.4),wpos(__xr.aed.powerHit))'); W(); click(); ok('開機', step(pg) == 'shirt')
        pg.evaluate('aimAt(bpos(.7,.7,-.3),bpos(0,.2,-.3))'); W(); click(); until(pg, 'pads'); W(1200); pg.screenshot(path=OUT/f'{V}_xr5_pads.png')
        def pad(i, to):
            pg.wait_for_function(f"__xr.P.get(__xr.pads[{i}]).state==='home'")
            pg.evaluate(f'aimAt(bpos(.85,.6,-.4),wpos(__xr.pads[{i}].g))'); W(); pg.evaluate('trig(1)'); W(500)
            pg.evaluate("t=>{const p=typeof t==='string'?tpos(t):bpos(...t),u=[p[0],p[1]+.1,p[2]+.001];aimAt(u,p)}", to); W(500)
            pg.screenshot(path=OUT/f'{V}_xr_hold{i}.png'); pg.evaluate('trig(0)'); W(700)
        pad(0, 'left'); ok('貼錯位置會退回', pg.evaluate('__xr.wrongs') == 1 and step(pg) == 'pads'); pg.screenshot(path=OUT/f'{V}_xr6_wrong.png')
        pad(0, [1.2, .6, .5]); ok('沒碰到身體不算貼錯', pg.evaluate('__xr.wrongs') == 1)
        pad(0, 'right'); ok('右胸貼片貼好', pg.evaluate("__xr.P.get(__xr.pads[0]).state") == 'on')
        pad(1, 'left'); ok('兩片貼好、完成', step(pg) == 'done'); W(1500); pg.screenshot(path=OUT/f'{V}_xr7_done.png')
        pg.evaluate('aimAt(bpos(.8,.9,-.3),wpos(__xr.panel.btnHit))'); W(); click(); ok('再玩一次回到開頭', step(pg) == 'place')
        pg.close()

    if MODE in ('all', 'wall'):
        # 模擬做過房間設定：前後各一面真牆
        pg = page(True); pg.check('#pRoom'); pg.click('#xr'); pg.evaluate(HELP); pg.wait_for_timeout(500)
        pg.evaluate('''()=>{const V=(x,y,z)=>new __xr.THREE.Vector3(x,y,z);__xr.setWalls([{c:V(0,1.3,-3),n:V(0,0,1),along:V(1,0,0),half:2.5},{c:V(0,1.3,2.4),n:V(0,0,-1),along:V(1,0,0),half:2.5},{c:V(2.5,1.3,0),n:V(-1,0,0),along:V(0,0,1),half:2.5}]);look([0,1.6,0],[0,.2,-1.5]);aimAt([.2,1.1,-.2],[0,0,-1.5]);}''')
        pg.wait_for_timeout(400); pg.evaluate('trig(1)'); pg.wait_for_timeout(300); pg.evaluate('trig(0)'); pg.wait_for_timeout(800)
        w = pg.evaluate('wpos(__xr.port.win.g)'); c = pg.evaluate('wpos(__xr.cab.g)')
        ok('窗開在前方的真牆', abs(w[2] + 2.97) < .02, w); ok('AED 箱掛在後方的真牆', abs(c[2] - 2.4) < .02, c)
        ok('路人沒有穿牆', all(z > -2.9 for z in pg.evaluate('__xr.port.people.map(p=>wpos(p.g)[2])')))
        pg.close()
        # 關掉場景
        pg = page(True); pg.check('#pNone'); pg.click('#xr'); pg.evaluate(HELP); pg.wait_for_timeout(500)
        pg.evaluate('look([0,1.6,0],[0,.2,-1.5]);aimAt([.2,1.1,-.2],[0,0,-1.5])'); pg.wait_for_timeout(400); pg.evaluate('trig(1)'); pg.wait_for_timeout(300)
        ok('關掉場景後只有教室', step(pg) == 'find' and not pg.evaluate('__xr.port.g.visible')); pg.close()
    if MODE in ('all', 'pc'):
        # ---- 滑鼠 ----
        pg = page(False); ok('電腦沒有透視時按鈕停用', not pg.is_enabled('#xr')); pg.screenshot(path=OUT/'pc0_start.png')
        pg.check('#pRoom'); pg.click('#desk'); pg.wait_for_timeout(500)
        pt = lambda e: pg.evaluate("e=>{const T=__xr.THREE,b=(x,y,z)=>__xr.body.g.localToWorld(new T.Vector3(x,y,z)),v=eval(e);v.project(__xr.camera);return [(v.x+1)/2*innerWidth,(1-v.y)/2*innerHeight]}", e)
        def clk(e): x, y = pt(e); pg.mouse.move(x, y); pg.wait_for_timeout(200); pg.mouse.click(x, y); pg.wait_for_timeout(500)
        WP = lambda o: f'{o}.getWorldPosition(new T.Vector3())'
        cam = lambda pos, to: pg.evaluate("([p,e])=>{const T=__xr.THREE,b=(x,y,z)=>__xr.body.g.localToWorld(new T.Vector3(x,y,z));__xr.camera.position.copy(eval(p));__xr.camera.lookAt(eval(e));}", [pos, to]) or pg.wait_for_timeout(500)
        pg.mouse.move(600, 520); pg.wait_for_timeout(300); pg.mouse.click(600, 520); ok('滑鼠：放好傷者', step(pg) == 'find'); pg.wait_for_timeout(800); pg.evaluate('__xr.camera.position.z+=1.2;__xr.camera.rotation.x=-.2'); pg.wait_for_timeout(600); pg.screenshot(path=OUT/'pc1_port.png'); pg.evaluate('__xr.camera.position.z-=1.2')
        cam('__xr.camera.position', WP('__xr.cab.g')); until(pg, 'open'); clk(WP('__xr.cab.doorHit')); until(pg, 'take'); clk(WP('__xr.aed.hit'))
        cam('b(1.1,1.2,-.3)', 'b(.1,0,-.35)'); clk('b(.6,0,-.5)'); until(pg, 'power'); clk(WP('__xr.aed.powerHit')); clk('b(0,.2,-.3)'); until(pg, 'pads'); pg.wait_for_timeout(1000)
        cam('b(1.15,1.25,-.35)', 'b(.4,0,-.4)'); pg.screenshot(path=OUT/'pc1_pads.png')
        for i, w in enumerate(['right', 'left']): clk(WP(f'__xr.pads[{i}].g')); clk(f"__xr.body.g.localToWorld(__xr.padCenter(__xr.body.targets.{w}))")
        pg.screenshot(path=OUT/'pc2_before.png'); ok('滑鼠：完成', step(pg) == 'done'); pg.wait_for_timeout(1500); pg.screenshot(path=OUT/'pc2_done.png')
        pg.click('#back'); ok('離開回到開始畫面', pg.is_visible('#start'))
    if MODE in ('all', 'pc'):
        # 玩家和傷者在房間各處（含牆邊、角落），所有東西都不能穿牆
        pg.click('#desk'); pg.wait_for_timeout(300)
        r = pg.evaluate("""()=>{const X=__xr,V=new X.THREE.Vector3(),bad=[],B=new X.THREE.Box3();let n=0,noWin=0,near=9;const hist=[0,0,0,0];
          const g=[-3.2,-1.6,0,1.6,3.2];for(const px of g)for(const pz of g)for(let a=0;a<12;a++)for(const L of [.9,1.8,3]){
            const t=a*Math.PI/6;X.tryPlace(px,pz,px+Math.cos(t)*L,pz+Math.sin(t)*L);n++;const at=[px,pz,a*30,L];
            const chk=(o,m,name)=>{if(!o.visible)return;o.getWorldPosition(V);if(Math.max(Math.abs(V.x),Math.abs(V.z))>3.5-m)bad.push([name,...at,V.x.toFixed(2),V.z.toFixed(2)]);};
            X.port.people.forEach(p=>chk(p.g,.41,'路人'));X.port.piles.flat().forEach(o=>chk(o.o,.29,'小物'));chk(X.cab.g,-.01,'AED箱');chk(X.port.win.g,-.01,'窗');
            [[0,-.9],[0,.9],[.4,0],[-.4,0]].forEach(([x,z])=>{X.body.g.localToWorld(V.set(x,0,z));if(Math.max(Math.abs(V.x),Math.abs(V.z))>3.5)bad.push(['傷者',...at,V.x.toFixed(2),V.z.toFixed(2)]);});
            near=Math.min(near,Math.hypot(X.body.g.position.x-px,X.body.g.position.z-pz));hist[X.port.people.filter(p=>p.g.visible).length]++;if(!X.port.win.g.visible)noWin++;}
          return {n,bad:bad.length,ex:bad.slice(0,6),hist,noWin,near};}""")
        ok(f"{r['n']} 種站位都沒有穿牆", r['bad'] == 0 and r['near'] > .8, r)
        for i, q in enumerate([(-1, 0, 1.9, .3), (2.2, 2.2, 3.4, 3.4), (3.2, 0, 3.2, -2.5)]):
            pg.evaluate("q=>{__xr.tryPlace(...q);const c=__xr.camera,b=__xr.body.g.position,d=c.position.clone().sub(b).setY(0).normalize();c.position.addScaledVector(d,1.2);c.position.x=Math.max(-3.3,Math.min(3.3,c.position.x));c.position.z=Math.max(-3.3,Math.min(3.3,c.position.z));c.lookAt(b.x,.7,b.z);__xr.panel.g.visible=false;}", list(q)); pg.wait_for_timeout(500); pg.screenshot(path=OUT/f'pc_wall{i}.png')
    if MODE in ('all', 'plaza'):
        # 廣場（滑鼠）：四個方向的畫面，以及各種站位都不會碰到攤位
        pg = page(False); pg.click('#desk'); pg.wait_for_timeout(800); ok('預設是廣場', pg.evaluate('__xr.plaza.g.visible'))
        r = pg.evaluate("""()=>{const X=__xr,V=new X.THREE.Vector3(),R=X.PR;let n=0,far=0,near=9,ppl=9;for(const pr of [0,2,3.4])for(let a=0;a<12;a++)for(let b=0;b<12;b++)for(const L of [.9,1.8,3]){const px=Math.cos(a*.5236)*pr,pz=Math.sin(a*.5236)*pr;
          X.tryPlace(px,pz,px+Math.cos(b*.5236)*L,pz+Math.sin(b*.5236)*L);n++;[...X.port.people.map(p=>p.g),...X.port.piles.flat().map(p=>p.o),X.cab.g].filter(o=>o.visible).forEach(o=>{o.getWorldPosition(V);far=Math.max(far,Math.hypot(V.x,V.z));});near=Math.min(near,Math.hypot(X.body.g.position.x-px,X.body.g.position.z-pz));ppl=Math.min(ppl,X.port.people.filter(p=>p.g.visible).length);}return {n,far,near,ppl};}""")
        ok('東西都在空地裡', r['far'] < 6.6 and r['near'] > .8 and r['ppl'] == 3, r)
        pg.evaluate("__xr.tryPlace(0,1,-.2,-1.2);__xr.panel.g.visible=false")
        for i, (x, z, tx, ty, tz) in enumerate([(0, 1.6, 0, 1.2, -3), (0, 0, 5, 1.4, -2), (0, 0, 1, 1.4, 5), (0, 0, -5, 1.4, 0), (0, 0, -4, 1.4, -4), (0, 1, 0, 1.2, 5)]):
            pg.evaluate("([x,z,a,b,c])=>{__xr.camera.position.set(x,1.6,z);__xr.camera.lookAt(a,b,c)}", [x, z, tx, ty, tz]); pg.wait_for_timeout(500); pg.screenshot(path=OUT/f'plaza{i}.png')
    ok('沒有程式錯誤', not errs, errs[:5]); b.close()
with sync_playwright() as p: run(p, sys.argv)
print(f'全部通過，共 {n} 項')
