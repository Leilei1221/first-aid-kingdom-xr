"""模擬 Quest 3 走完整個流程，再用滑鼠走一次。
用法：先在專案根目錄 python3 -m http.server 8790，再 python3 -u tools/xr_test.py [截圖資料夾] [xr|vr|wall|pc|plaza|cal|mix|hand|near|flow|exit|find|voice|exam|examweb]（不寫就全部跑，可同時各跑一段）"""
import os, sys, pathlib
from playwright.sync_api import sync_playwright
OUT = pathlib.Path(sys.argv[1] if len(sys.argv) > 1 else 'shots'); OUT.mkdir(exist_ok=True)
URL = os.environ.get('XR_URL', 'http://localhost:8790/') + 'index.html#debug'
IWER = (pathlib.Path(__file__).parent / 'vendor/iwer.min.js').read_text()
SETUP = IWER + """
;window.dev=new IWER.XRDevice(IWER.metaQuest3,{stereoEnabled:false});dev.installRuntime({forceInstall:true});dev.position.set(0,1.6,0);
"""
HELP = """()=>{const T=__xr.THREE;__xr.RULE.dt=.2; /* 模擬器畫格慢，讓時間照實際走 */
window.aimAt=(from,to)=>{const m=new T.Matrix4().lookAt(new T.Vector3(...from),new T.Vector3(...to),new T.Vector3(0,1,0)),q=new T.Quaternion().setFromRotationMatrix(m),c=dev.controllers.right;c.position.set(...from);c.quaternion.set(q.x,q.y,q.z,q.w);};
window.look=(from,to)=>{const m=new T.Matrix4().lookAt(new T.Vector3(...from),new T.Vector3(...to),new T.Vector3(0,1,0)),q=new T.Quaternion().setFromRotationMatrix(m);dev.position.set(...from);dev.quaternion.set(q.x,q.y,q.z,q.w);};
window.trig=v=>dev.controllers.right.updateButtonValue('trigger',v);
window.wpos=o=>o.getWorldPosition(new T.Vector3()).toArray();
window.bpos=(x,y,z)=>__xr.body.g.localToWorld(new T.Vector3(x,y,z)).toArray();
window.lookYaw=y=>{const p=dev.position;look([p.x,p.y,p.z],[p.x-Math.sin(y),p.y-.1,p.z-Math.cos(y)]);};
window.both=(l,r)=>{for(const [k,p] of [['left',l],['right',r]]){dev.controllers[k].position.set(...p);dev.hands[k].position.set(...p);}};
window.wide=(d)=>{const p=dev.position,y=__xr.scan?__xr.scan.yaw:0,c=Math.cos(y)*d,s=Math.sin(y)*d,f=[-Math.sin(y)*.25,-Math.cos(y)*.25];both([p.x-c+f[0],p.y-.3,p.z+s+f[1]],[p.x+c+f[0],p.y-.3,p.z-s+f[1]]);};
window.fakeM=null;window.fake=(yaw,x,y,z)=>{const q=new T.Quaternion().setFromAxisAngle(new T.Vector3(0,1,0),yaw),p=new T.Vector3(x,0,z);window.fakeM={q,p,y,i:q.clone().invert()};window.real=(a,b,c)=>new T.Vector3(a,b,c).applyQuaternion(q).add(p).add(new T.Vector3(0,y,0)).toArray();};
window.manH=(x,z)=>{const r=(x/.09)**2+((z+.74)/.12)**2;return Math.max(r<1?.2*Math.sqrt(1-r*.6):0,z>-.6&&z<.05&&Math.abs(x)<.21-(z+.6)*.07?.2:0);};
window.eyesOn=()=>{window.eye=setInterval(()=>{if(__xr.step!=='cal'||!fakeM)return;const h=__xr.camera.getWorldPosition(new T.Vector3()),d=__xr.camera.getWorldDirection(new T.Vector3());if(d.y>-.2)return;const g=h.clone().addScaledVector(d,-h.y/d.y);
  for(let i=0;i<500;i++){const p=new T.Vector3(g.x+(Math.random()-.5)*2,0,g.z+(Math.random()-.5)*2),l=p.clone().sub(fakeM.p).applyQuaternion(fakeM.i),k=manH(l.x,l.z);p.y=(k?k+fakeM.y:0)+(Math.random()+Math.random()-1)*.015;__xr.map.add(p,h);}},100);};
window.err=()=>{const a=bpos(0,0,-.3),b=real(0,0,-.3);return [Math.hypot(a[0]-b[0],a[2]-b[2]),Math.abs(a[1]-b[1]),__xr.body.g.localToWorld(new T.Vector3(0,0,-.8)).distanceTo(new T.Vector3(...real(0,0,-.8)))];};
window.key=k=>{const o=__xr.finder.keys[k].g,c=o.localToWorld(new T.Vector3(.05,.05,.35)).toArray();aimAt(c,wpos(o));};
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
    def until(pg, s): pg.wait_for_function(f"__xr.step==='{s}'", timeout=45000)
    def lookpads(pg):
        # 開機後，AED 先請人解開衣物
        until(pg, 'shirt'); pg.evaluate('look(bpos(1,1.1,-.3),bpos(0,.1,-.35))'); pg.wait_for_timeout(300)

    def scan(pg, wide=True):
        # 張手（需要時）、左看、右看
        if wide: pg.evaluate('lookYaw(__xr.scan.yaw);wide(.6)'); pg.wait_for_function('!__xr.scan||__xr.scan.arms', timeout=45000)
        y = pg.evaluate('__xr.scan.yaw')
        pg.evaluate('y=>lookYaw(y+.95)', y); pg.wait_for_function('__xr.scan.L', timeout=45000); pg.evaluate('y=>lookYaw(y-.95)', y)
    def intro(pg, at, tut=False):
        # 練習 → 環境安全 → 拍肩 → 看呼吸 → 求救，最後停在「去拿 AED」
        until(pg, 'tutTouch')
        if not tut: pg.evaluate('__xr.endTut();__xr.RULE.breath=1.2')
        pg.evaluate('p=>look(p,bpos(0,.2,-.3))', at); until(pg, 'safe'); scan(pg, False); until(pg, 'tap'); pg.evaluate('p=>look(p,bpos(0,.2,-.3))', at)
        hand = pg.evaluate("!!__xr.pointers.find(p=>p.src?.handedness==='right')?.src.hand")
        for i in (0, 1): pg.evaluate('([i,h])=>h?put("tip",wpos(__xr.shoulders[i])):aimAt(wpos(__xr.shoulders[i]),bpos(0,0,0))', [i, hand]); pg.wait_for_timeout(500)
        until(pg, 'breath'); pg.wait_for_function("__xr.step==='call'", timeout=60000); pg.evaluate('p=>look(p,wpos(__xr.port.people.find(p=>p.g.visible).g).map((v,i)=>i===1?1.3:v))', at)
        pg.wait_for_function("__xr.step==='find'", timeout=60000); pg.evaluate('p=>look(p,bpos(0,.2,-.3))', at)
    def ending(pg, hand=False):
        # 分析 → 建議電擊 → 按下電擊鈕
        until(pg, 'analyze'); pg.evaluate('look(bpos(1,1.1,-.3),bpos(0,.1,-.35))'); pg.wait_for_timeout(300); scan(pg); pg.wait_for_function("__xr.step==='shock'", timeout=60000)
        scan(pg); pg.wait_for_function('__xr.scan.ok', timeout=45000); pg.evaluate('look(bpos(1,1.1,-.3),wpos(__xr.aed.shockHit))'); pg.wait_for_timeout(400)
        if hand: pg.evaluate("(()=>{const P=y=>__xr.aed.g.localToWorld(new __xr.THREE.Vector3(.1,y,.066)).toArray();return slide('tip',P(.14),P(.08));})()")
        else: pg.evaluate('aimAt(bpos(.85,.6,-.4),wpos(__xr.aed.shockHit))'); pg.wait_for_timeout(400); pg.evaluate('trig(1)'); pg.wait_for_timeout(250); pg.evaluate('trig(0)')
        pg.wait_for_function("__xr.step==='done'", timeout=60000); pg.wait_for_timeout(500)

    for V in ('room', 'plaza'):
        if MODE not in ('all', {'room': 'xr', 'plaza': 'vr'}[V]): continue
        # ---- 眼鏡 ----
        pg = page(True); ok('偵測到眼鏡', pg.is_enabled('#xr')); pg.check('#pPlaza' if V == 'plaza' else '#pRoom'); pg.click('#xr')
        pg.evaluate(HELP); pg.wait_for_timeout(500); ok('進入放置步驟', step(pg) == 'place')
        W = lambda ms=400: pg.wait_for_timeout(ms)
        def click(): pg.evaluate('trig(1)'); W(250); pg.evaluate('trig(0)'); W(250)
        pg.evaluate('look([0,1.6,0],[0,.2,-1.5]);aimAt([.2,1.1,-.2],[0,0,-1.5])'); W(); pg.screenshot(path=OUT/f'{V}_xr1_place.png')
        click(); ok('放好傷者，先練習操作', step(pg) == 'tutTouch'); intro(pg, [0, 1.6, 0]); ok('走到拿 AED', step(pg) == 'find'); W(1200); pg.evaluate('look([.3,1.6,.6],bpos(-1,.9,0))'); W(900); pg.screenshot(path=OUT/f'{V}_xr1b_port.png')
        ok('港口場景出現', pg.evaluate('__xr.port.g.visible')); print('   每格繪製次數', pg.evaluate('__xr.renderer.info.render.calls'), '三角形', pg.evaluate('__xr.renderer.info.render.triangles'))
        ok('模式正確', pg.evaluate('__xr.renderer.xr.getSession().environmentBlendMode') == ('opaque' if V == 'plaza' else 'alpha-blend'), pg.evaluate('__xr.renderer.xr.getSession().environmentBlendMode'))
        c = pg.evaluate('wpos(__xr.cab.g)'); ok('AED 在玩家背後', c[2] > 1, c)
        pg.evaluate('look([0,1.6,0],wpos(__xr.cab.g))'); until(pg, 'open'); W(700); pg.screenshot(path=OUT/f'{V}_xr2_cabinet.png')
        pg.evaluate('aimAt([.2,1.2,.3],wpos(__xr.cab.doorHit))'); W(); click(); until(pg, 'take'); W(); pg.screenshot(path=OUT/f'{V}_xr3_open.png')
        pg.evaluate('aimAt([.2,1.2,.5],wpos(__xr.aed.hit))'); W(); pg.evaluate('trig(1)'); W(700); ok('拿起 AED', pg.evaluate('__xr.aed.g.parent===__xr.scene'))
        pg.evaluate('trig(0)'); W(600); ok('放太遠不會過關', step(pg) == 'take')
        pg.evaluate('aimAt([.2,1,.6],wpos(__xr.aed.hit))'); W(); pg.evaluate('trig(1)'); W(600)
        pg.evaluate('look(bpos(1,1.1,-.3),bpos(0,.1,-.35));aimAt(bpos(.8,.5,-.4),bpos(.6,.1,-.5))'); W(700); pg.evaluate('trig(0)'); until(pg, 'power'); W(); pg.screenshot(path=OUT/f'{V}_xr4_aed.png')
        pg.evaluate('aimAt(bpos(.85,.6,-.4),wpos(__xr.aed.powerHit))'); W(); click(); lookpads(pg); pg.wait_for_function("__xr.said.at(-1)==='clothes'", timeout=20000); ok('開機後先說解開衣物', True)
        pg.evaluate('aimAt(bpos(.7,.7,-.3),bpos(0,.2,-.3))'); W(); click(); until(pg, 'look'); W(1200); pg.screenshot(path=OUT/f'{V}_xr5_pads.png')
        def pad(i, to):
            pg.wait_for_function(f"__xr.P.get(__xr.pads[{i}]).state==='home'")
            pg.evaluate(f'aimAt(bpos(.85,.6,-.4),wpos(__xr.pads[{i}].g))'); W(); pg.evaluate('trig(1)'); W(500)
            pg.evaluate("t=>{const p=typeof t==='string'?tpos(t):bpos(...t),u=[p[0],p[1]+.1,p[2]+.001];aimAt(u,p)}", to); W(500)
            pg.screenshot(path=OUT/f'{V}_xr_hold{i}.png'); pg.evaluate('trig(0)'); W(700)
        pad(0, 'left'); ok('貼錯位置會退回', pg.evaluate('__xr.wrongs') == 1 and step(pg) == 'pads'); pg.screenshot(path=OUT/f'{V}_xr6_wrong.png')
        pad(0, [1.2, .6, .5]); ok('沒碰到身體不算貼錯', pg.evaluate('__xr.wrongs') == 1)
        pad(0, 'right'); ok('右胸貼片貼好', pg.evaluate("__xr.P.get(__xr.pads[0]).state") == 'on')
        pad(1, 'left'); ok('兩片貼好，開始分析', step(pg) == 'analyze'); ending(pg); ok('電擊完成', pg.wait_for_function("__xr.said.at(-1)==='cpr'", timeout=60000) and pg.evaluate('__xr.said.slice(-3).join()') == 'delivered,confirm,cpr'); W(1500); pg.screenshot(path=OUT/f'{V}_xr7_done.png')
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
        ok('關掉場景後只有三位路人', step(pg) == 'tutTouch' and not pg.evaluate('__xr.port.win.g.visible||__xr.port.piles.flat().some(o=>o.o.visible)') and pg.evaluate('__xr.port.people.some(p=>p.g.visible)')); pg.evaluate('trig(0)'); intro(pg, [0, 1.6, 0]); ok('只有教室也走得完求救', True); pg.close()
    if MODE in ('all', 'pc'):
        # ---- 滑鼠 ----
        pg = page(False); ok('電腦沒有透視時按鈕停用', not pg.is_enabled('#xr')); pg.screenshot(path=OUT/'pc0_start.png')
        pg.check('#pRoom'); pg.click('#desk'); pg.wait_for_timeout(500)
        pt = lambda e: pg.evaluate("e=>{const T=__xr.THREE,b=(x,y,z)=>__xr.body.g.localToWorld(new T.Vector3(x,y,z)),v=eval(e);v.project(__xr.camera);return [(v.x+1)/2*innerWidth,(1-v.y)/2*innerHeight]}", e)
        def clk(e): x, y = pt(e); pg.mouse.move(x, y); pg.wait_for_timeout(200); pg.mouse.click(x, y); pg.wait_for_timeout(500)
        WP = lambda o: f'{o}.getWorldPosition(new T.Vector3())'
        cam = lambda pos, to: pg.evaluate("([p,e])=>{const T=__xr.THREE,b=(x,y,z)=>__xr.body.g.localToWorld(new T.Vector3(x,y,z));__xr.camera.position.copy(eval(p));__xr.camera.lookAt(eval(e));}", [pos, to]) or pg.wait_for_timeout(500)
        pg.mouse.move(600, 520); pg.wait_for_timeout(300); pg.mouse.click(600, 520); ok('滑鼠：放好傷者', step(pg) == 'safe'); pg.wait_for_timeout(800); pg.evaluate('__xr.camera.position.z+=1.2;__xr.camera.rotation.x=-.2'); pg.wait_for_timeout(600); pg.screenshot(path=OUT/'pc1_port.png'); pg.evaluate('__xr.camera.position.z-=1.2;__xr.RULE.breath=1.2')
        def pcscan():
            for d in (.95, -.95): pg.evaluate('d=>{__xr.camera.rotation.set(-.15,__xr.scan.yaw+d,0)}', d); pg.wait_for_timeout(500)
        pcscan(); until(pg, 'tap'); cam('b(1.2,1.4,-.35)', 'b(0,0,-.35)'); clk(WP('__xr.shoulders[0]')); clk(WP('__xr.shoulders[1]')); until(pg, 'breath'); until(pg, 'call'); cam('__xr.camera.position', WP('__xr.port.people.find(p=>p.g.visible).g') + '.setY(1.3)')
        pg.wait_for_timeout(900); pg.screenshot(path=OUT/'pc1_call.png'); pg.wait_for_function("__xr.step==='find'", timeout=60000)
        cam('__xr.camera.position', WP('__xr.cab.g')); until(pg, 'open'); clk(WP('__xr.cab.doorHit')); until(pg, 'take'); clk(WP('__xr.aed.hit'))
        cam('b(1.1,1.2,-.3)', 'b(.1,0,-.35)'); clk('b(.6,0,-.5)'); until(pg, 'power'); clk(WP('__xr.aed.powerHit')); until(pg, 'shirt'); cam('b(1.1,1.2,-.3)', 'b(.1,0,-.35)'); clk('b(0,.2,-.3)'); until(pg, 'look'); pg.wait_for_timeout(1000)
        cam('b(1.15,1.25,-.35)', 'b(.4,0,-.4)'); pg.screenshot(path=OUT/'pc1_pads.png')
        for i, w in enumerate(['right', 'left']): clk(WP(f'__xr.pads[{i}].g')); clk(f"__xr.body.g.localToWorld(__xr.padCenter(__xr.body.targets.{w}))")
        until(pg, 'analyze'); pg.wait_for_timeout(300); pg.screenshot(path=OUT/'pc2_before.png')
        for k in range(2): clk(WP('__xr.panel.btnHit')); ok('滑鼠：用按鈕代替張手', pg.evaluate('__xr.scan.arms')); pcscan(); (until(pg, 'shock') or pg.wait_for_timeout(300)) if k == 0 else None
        cam('b(1.1,1.2,-.3)', WP('__xr.aed.shockHit')); clk(WP('__xr.aed.shockHit')); until(pg, 'done'); ok('滑鼠：完成', True); pg.wait_for_timeout(1500); pg.screenshot(path=OUT/'pc2_done.png')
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
    if MODE in ('all', 'find'):
        # 配合假人：看地板格線自動找、看著停住、拖動微調
        pg = page(True); ok('預設不用假人', not pg.is_checked('#manikin')); pg.check('#manikin'); ok('用假人時也能選廣場', pg.is_enabled('#pPlaza') and pg.is_checked('#pPlaza')); pg.check('#pNone'); pg.screenshot(path=OUT/'cal0_start.png'); W = lambda ms=400: pg.wait_for_timeout(ms)
        def click(): pg.evaluate('trig(1)'); W(250); pg.evaluate('trig(0)'); W(300)
        def key(k): pg.evaluate('k=>key(k)', k); W(500); click()
        pg.click('#xr'); pg.evaluate(HELP); W(); ok('先進入找假人', step(pg) == 'cal'); ok('是透視模式', pg.evaluate('__xr.renderer.xr.getSession().environmentBlendMode') == 'alpha-blend')
        # 單獨驗算：各種位置、方向、墊高
        r = pg.evaluate("""()=>{const X=__xr,T=X.THREE;let nul=0,flip=0,worst=[],ang=[];for(let i=0;i<60;i++){const yaw=Math.random()*6.283,y=i%3?0:.12;fake(yaw,Math.random(),y,Math.random());const m=X.makeMap(),c=new T.Vector3(...real(0,0,-.3)),h=c.clone().add(new T.Vector3(1.1,1.5,0));
          for(let k=0;k<7000;k++){const p=new T.Vector3(c.x+(Math.random()-.5)*2.2,0,c.z+(Math.random()-.5)*2.2),l=p.clone().sub(fakeM.p).applyQuaternion(fakeM.i),q=manH(l.x,l.z);p.y=(q?q+y:0)+(Math.random()+Math.random()-1)*.02;m.add(p,h);}
          const f=X.detect(m.raised(),c,m.floor);if(!f){nul++;continue;}const d=Math.abs(Math.atan2(Math.sin(f.yaw-yaw),Math.cos(f.yaw-yaw)));if(d>1.57){flip++;continue;}ang.push(d*57.3);const g=new T.Vector3(0,0,-.3).applyAxisAngle(new T.Vector3(0,1,0),f.yaw).add(f.pos);worst.push(Math.hypot(g.x-c.x,g.z-c.z));}
          const box=(w,l,h)=>{const o=[];for(let x=0;x<w;x+=.05)for(let z=0;z<l;z+=.05)o.push({x:Math.round(x/.05),z:Math.round(z/.05),y:h});return o;},n=new T.Vector3(.1,0,.1);fakeM=null;
          return {nul,flip,worst:Math.max(...worst),ang:Math.max(...ang),bag:X.detect(box(.3,.35,.3),n),line:X.detect(box(.05,1.5,.1),n),none:X.detect([],n)};}""")
        ok('60 種假人位置都找得到、頭腳沒反、胸口誤差 9 公分內', r['nul'] == 0 and r['flip'] == 0 and r['worst'] < .09 and r['ang'] < 8, r); ok('書包、電線不會當成假人', r['bag'] is None and r['line'] is None and r['none'] is None, r)
        # 沒有高度資料：看著胸口停住
        pg.evaluate('look([.9,1.5,-.4],[.2,.1,-1.1]);aimAt([.95,1.1,-.3],[1.6,0,-3])'); W(1500); ok('剛開始看不會馬上定位', step(pg) == 'cal'); pg.screenshot(path=OUT/'cal1_gaze.png'); until(pg, 'fit'); g = pg.evaluate('bpos(0,0,-.3)'); ok('看著停住就放在那裡', abs(g[0] - .2) < .06 and abs(g[2] + 1.1) < .06, g); W(900); pg.screenshot(path=OUT/'cal2_fit.png')
        pg.evaluate('aimAt([1.2,1.2,.4],[2,.5,2])'); click(); ok('指著別處按扳機不會誤按', step(pg) == 'fit')
        # 拖動：胸口移動、頭轉方向、頭腳對調
        drag = lambda a, d: (pg.evaluate('p=>dev.controllers.right.position.set(...p)', a), W(500), pg.evaluate('trig(1)'), W(400), pg.evaluate('p=>dev.controllers.right.position.set(...p)', [x + y for x, y in zip(a, d)]), W(500), pg.evaluate('trig(0)'), W(300))
        c0 = pg.evaluate('bpos(0,0,-.3)'); drag(pg.evaluate('bpos(0,.2,-.3)'), [.15, .02, -.1]); c1 = pg.evaluate('bpos(0,0,-.3)'); ok('捏住胸口拖動', abs(c1[0] - c0[0] - .15) < .01 and abs(c1[2] - c0[2] + .1) < .01 and abs(c1[1] - c0[1]) < .001, [c0, c1])
        y0 = pg.evaluate('__xr.calib.yaw'); h0 = pg.evaluate('bpos(0,.15,-.8)'); drag(h0, [0, 0, .15]); c2 = pg.evaluate('bpos(0,0,-.3)'); ok('捏住頭拖動是轉方向，胸口不跑掉', abs(pg.evaluate('__xr.calib.yaw') - y0) > .15 and max(abs(a - b) for a, b in zip(c1, c2)) < .002, [y0, c1, c2])
        y0 = pg.evaluate('__xr.calib.yaw'); key('swap'); d = abs(pg.evaluate('__xr.calib.yaw') - y0); c3 = pg.evaluate('bpos(0,0,-.3)'); ok('頭腳對調，胸口不動', abs(d - 3.1416) < .01 and max(abs(a - b) for a, b in zip(c3, c2)) < .002, d)
        c0 = pg.evaluate('bpos(0,0,-.3)'); pg.evaluate("dev.controllers.right.updateAxes('thumbstick',1,0)"); W(700); pg.evaluate("dev.controllers.right.updateAxes('thumbstick',0,0)"); W(150); c1 = pg.evaluate('bpos(0,0,-.3)'); d = sum((a - b) ** 2 for a, b in zip(c0, c1)) ** .5; ok('搖桿也可以微調', .004 < d < .08, d)
        # 有高度資料：自動找到
        key('again'); ok('重新找', step(pg) == 'cal'); pg.evaluate('fake(.7,.35,.12,-.8);look([1.1,1.5,-.6],real(0,.1,-.35));eyesOn()'); W(900); pg.screenshot(path=OUT/'cal3_grid.png'); until(pg, 'fit'); e = pg.evaluate('err()'); ok('自動找到假人', e[0] < .07 and e[1] < .03 and e[2] < .12, e); ok('格子變綠', pg.evaluate('__xr.finder.tiles.count') > 60, pg.evaluate('__xr.finder.tiles.count')); W(900); pg.screenshot(path=OUT/'cal4_auto.png')
        key('ok'); ok('碰「對準了」就開始', step(pg) == 'tutTouch' and not pg.evaluate('__xr.finder.board.visible||__xr.finder.g.visible')); pg.close()
        # 徒手：捏住拖動、手指按按鈕
        pg = page(True); pg.check('#pNone'); pg.check('#manikin'); pg.evaluate("dev.primaryInputMode='hand'"); pg.click('#xr'); pg.evaluate(HELP); W(600); pg.evaluate("""()=>{const T=__xr.THREE;window.H=dev.hands.right;window.R=()=>__xr.pointers.find(p=>p.src&&p.src.hand&&p.src.handedness==='right');window.pinch=v=>H.updatePinchValue(v);
          window.put=async(w,to)=>{for(let i=0;i<5;i++){const c=R().hand[w],p=H.position;p.set(p.x+to[0]-c.x,p.y+to[1]-c.y,p.z+to[2]-c.z);await new Promise(r=>setTimeout(r,120));}};look([.9,1.1,-.6],[.2,.1,-1]);}""")
        until(pg, 'fit'); W(500); c0 = pg.evaluate('bpos(0,0,-.3)'); pg.evaluate('put("grasp",bpos(0,.2,-.3))'); W(); pg.evaluate('pinch(1)'); W(500); ok('徒手捏住輪廓', pg.evaluate('!!R().drag&&!R().drag.turn')); a = pg.evaluate('bpos(0,.2,-.3)'); pg.evaluate('p=>put("grasp",p)', [a[0] + .12, a[1], a[2]]); W(300); pg.evaluate('pinch(0)'); W(500); c1 = pg.evaluate('bpos(0,0,-.3)'); ok('徒手拖動', abs(c1[0] - c0[0] - .12) < .05, [c0, c1]); pg.screenshot(path=OUT/'cal5_hand.png')
        pg.evaluate('''async()=>{const o=__xr.finder.keys.ok.g,P=z=>o.localToWorld(new __xr.THREE.Vector3(0,0,z)).toArray();await put('tip',P(.08));const p=H.position,a=P(.08),b=P(-.03),s=[p.x,p.y,p.z];for(let i=1;i<=10;i++){p.set(...s.map((v,j)=>v+(b[j]-a[j])*i/10));await new Promise(r=>setTimeout(r,100));}}'''); W(500); ok('手指按「對準了」', step(pg) == 'tutTouch'); pg.close()
    if MODE in ('all', 'voice'):
        # AED 語音：同一段一直重複，步驟換了才跳下一段
        pg = page(True); pg.check('#pNone'); pg.click('#xr'); pg.evaluate(HELP); W = lambda ms=400: pg.wait_for_timeout(ms); pg.evaluate('look([0,1.6,0],[0,.4,-1.5]);aimAt([.2,1.1,-.2],[0,0,-1.5])'); W(800); pg.evaluate('trig(1)'); W(300); pg.evaluate('trig(0)'); until(pg, 'tutTouch'); pg.wait_for_function('Object.keys(__xr.clips).length===14', timeout=30000)
        said = lambda: pg.evaluate('__xr.said'); n = lambda k: pg.wait_for_function('n=>__xr.said.length>=n', arg=k, timeout=60000)
        pg.evaluate("__xr.GAP.again=600;__xr.GAP.line=200;window.T0=[];const p=__xr.said.push;__xr.said.push=function(k){T0.push([k,performance.now()]);return p.call(this,k);};__xr.jump('shirt')"); n(3); ok('沒解開衣物就一直重複', said() == ['clothes'] * 3, said()); t = pg.evaluate('T0.map(x=>x[1])'); ok('一句講完才重複', min(b - a for a, b in zip(t, t[1:])) > 2600, t)
        pg.evaluate("__xr.jump('look')"); W(500); ok('做到了馬上跳下一段', said()[-1] == 'peel'); n(5); ok('撕電擊片也會重複', said()[-2:] == ['peel', 'peel'])
        k = len(said()); pg.evaluate("__xr.jump('pads')"); n(k + 4); ok('貼片兩句輪流', said()[k:k + 4] == ['place', 'icons'] * 2, said())
        k = len(said()); pg.evaluate("__xr.jump('shock')"); n(k + 4); ok('沒按電擊鈕就一直重複', said()[k:k + 4] == ['advise', 'button'] * 2)
        k = len(said()); pg.evaluate("__xr.jump('done')"); n(k + 3); W(4500); ok('電擊後三句只說一遍', said()[k:] == ['delivered', 'confirm', 'cpr'], said()[k:]); pg.close()
    if MODE in ('all', 'cal'):
        # 假人配完整流程，玩到一半重新找
        pg = page(True); pg.check('#manikin'); pg.check('#pNone'); W = lambda ms=400: pg.wait_for_timeout(ms); pg.click('#xr'); pg.evaluate(HELP); W()
        def click(): pg.evaluate('trig(1)'); W(250); pg.evaluate('trig(0)'); W(250)
        def key(k): pg.evaluate('k=>key(k)', k); W(500); click()
        B = lambda: (pg.evaluate("dev.controllers.right.updateButtonValue('b-button',1)"), W(250), pg.evaluate("dev.controllers.right.updateButtonValue('b-button',0)"), W(250))
        pg.evaluate('aimAt([1.3,1.1,-.3],[2,0,-3]);fake(.7,.2,.12,-1);look([.9,1.5,-.4],real(0,.1,-.35));eyesOn()'); until(pg, 'fit'); W(); key('ok'); ok('確認後開始', step(pg) == 'tutTouch'); intro(pg, [.9, 1.5, -.4]); W(600); pg.evaluate('look([.9,1.5,-.4],wpos(__xr.cab.g))'); until(pg, 'open')
        pg.evaluate('(()=>{const c=__xr.cab.g.localToWorld(new __xr.THREE.Vector3(.1,0,.7));aimAt(c.toArray(),wpos(__xr.cab.doorHit));})()'); W(); click(); until(pg, 'take'); W()
        pg.evaluate('(()=>{const c=__xr.cab.g.localToWorld(new __xr.THREE.Vector3(.1,0,.6));aimAt(c.toArray(),wpos(__xr.aed.hit));})()'); W(); pg.evaluate('trig(1)'); W(600)
        pg.evaluate('look(bpos(1,1.1,-.3),bpos(0,.1,-.35));aimAt(bpos(.8,.5,-.4),bpos(.6,.1,-.5))'); W(700); pg.evaluate('trig(0)'); until(pg, 'power'); W()
        pg.evaluate('aimAt(bpos(.85,.6,-.4),wpos(__xr.aed.powerHit))'); W(); click(); lookpads(pg); ok('開機', True); pg.evaluate('aimAt(bpos(.7,.7,-.3),bpos(0,.2,-.3))'); W(); click(); until(pg, 'look'); W(1000)
        def pad(i, to):
            pg.wait_for_function(f"__xr.P.get(__xr.pads[{i}]).state==='home'"); pg.evaluate(f'aimAt(bpos(.85,.6,-.4),wpos(__xr.pads[{i}].g))'); W(); pg.evaluate('trig(1)'); W(500)
            pg.evaluate("t=>{const p=tpos(t);aimAt([p[0],p[1]+.1,p[2]+.001],p)}", to); W(500); pg.evaluate('trig(0)'); W(700)
        pad(0, 'right'); ok('貼片貼在假人上', pg.evaluate('__xr.P.get(__xr.pads[0]).state') == 'on')
        # 玩到一半假人被推動：重新定位，進度保留
        B(); ok('玩到一半可以重新找', step(pg) == 'cal'); pg.evaluate('fake(.9,.28,.12,-1.06);aimAt([1.3,1.1,-.3],[2,0,-3]);look([.95,1.5,-.4],real(0,.1,-.35))'); until(pg, 'fit'); W(); key('ok'); e = pg.evaluate('err()'); ok('接回原來的步驟', step(pg) == 'pads' and e[0] < .07, e)
        ok('AED 跟著移到傷者身邊', pg.evaluate("__xr.aed.g.position.distanceTo(new __xr.THREE.Vector3(...bpos(.62,0,-.62)))") < .01); pg.evaluate('look(bpos(1,1.1,-.3),bpos(0,.1,-.35))'); W(); pg.screenshot(path=OUT/'cal3_pads.png')
        pad(1, 'left'); ending(pg); ok('完成', True); W(1200); pg.evaluate('aimAt(bpos(.8,.9,-.3),wpos(__xr.panel.btnHit))'); W(); click(); ok('下一位不用重新找，直接確認', step(pg) == 'fit'); W()
        key('ok'); ok('下一位開始', step(pg) == 'tutTouch'); pg.close()
    if MODE in ('all', 'mix'):
        # 假人配廣場：看教室定位，確認後變成廣場；走太遠或靠近真牆會淡掉
        pg = page(True); pg.check('#pPlaza'); pg.check('#manikin'); pg.click('#xr'); pg.evaluate(HELP); W = lambda ms=400: pg.wait_for_timeout(ms); W(600)
        def veil(v): # 模擬器畫格慢，等漸變跑完
            try: pg.wait_for_function('v=>Math.abs(__xr.veil-v)<.005', arg=v, timeout=60000); return True
            except Exception: print('   veil', pg.evaluate('__xr.veil')); return False
        ok('用透視模式進入定位', step(pg) == 'cal' and pg.evaluate('__xr.renderer.xr.getSession().environmentBlendMode') == 'alpha-blend'); ok('定位時看得到教室', pg.evaluate('__xr.veil') == 0)
        # 畫面中央的不透明度：0 是看得到教室，255 是整片廣場
        pg.evaluate("""()=>{const T=__xr.THREE,r=__xr.renderer;window.alpha=()=>{const x=r.xr.enabled,rt=new T.WebGLRenderTarget(64,64),c=new T.PerspectiveCamera(70,1,.05,400),h=__xr.camera.getWorldPosition(new T.Vector3()),b=new Uint8Array(64*64*4);
          c.position.copy(h);c.lookAt(h.x+Math.sin(ang)*5,h.y+1.2,h.z+Math.cos(ang)*5);r.xr.enabled=false;const o=r.getRenderTarget();r.setRenderTarget(rt);r.clear();__xr.panel.g.visible=false;r.render(__xr.scene,c);__xr.panel.g.visible=true;r.readRenderTargetPixels(rt,0,0,64,64,b);r.setRenderTarget(o);r.xr.enabled=x;rt.dispose();let s=0;for(let i=3;i<b.length;i+=4)s+=b[i];return s/4096;};window.ang=0;
          fake(.7,.2,.12,-1.1);aimAt([1.3,1.1,-.3],[2,0,-3]);look([.9,1.5,-.4],[.2,.2,-3.5]);}""")
        ok('畫面是透明的', pg.evaluate('alpha()') < 3, pg.evaluate('alpha()')); W(2500); ok('預先載入後就不畫廣場', not pg.evaluate('__xr.plaza.g.visible'))
        def click(): pg.evaluate('trig(1)'); W(250); pg.evaluate('trig(0)'); W(250)
        btn = lambda b: (pg.evaluate("b=>dev.controllers.right.updateButtonValue(b,1)", b), W(250), pg.evaluate("b=>dev.controllers.right.updateButtonValue(b,0)", b), W(250))
        pg.evaluate('look([.9,1.5,-.4],real(0,.1,-.35));eyesOn()'); W(900); pg.screenshot(path=OUT/'mix1_cal.png'); until(pg, 'fit'); W(300); ok('確認前仍看得到教室', pg.evaluate('__xr.veil') == 0)
        btn('a-button'); ok('確認後開始', step(pg) == 'tutTouch'); intro(pg, [.9, 1.5, -.4]); ok('變成廣場', veil(1) and pg.evaluate('alpha()') > 250, pg.evaluate('alpha()')); pg.screenshot(path=OUT/'mix2_plaza.png')
        r = pg.evaluate('({c:__xr.plaza.g.position.distanceTo(__xr.body.g.position.clone().setY(0)),d:Math.hypot(__xr.cab.g.position.x-__xr.camera.position.x,0),p:__xr.pallet.visible,port:__xr.port.g.visible,cab:__xr.cab.g.position.distanceTo(new __xr.THREE.Vector3(.9,1.3,-.4))})')
        ok('廣場以假人為中心，AED 在兩步內', r['c'] < .01 and r['cab'] < 1.4 and r['port'], r); ok('墊高的假人底下有木台', r['p'])
        print('   每格繪製次數', pg.evaluate('__xr.renderer.info.render.calls'), '三角形', pg.evaluate('__xr.renderer.info.render.triangles'))
        pg.evaluate('look([.2,1.6,-3.6],[.2,.3,-1.1])'); v = veil(0); a = pg.evaluate('alpha()'); ok('走太遠，廣場淡掉', v and a < 120, a); pg.screenshot(path=OUT/'mix3_far.png')
        pg.evaluate('look([.9,1.5,-.4],[.2,.2,-1.1])'); ok('走回來，廣場回來', veil(1))
        pg.evaluate("__xr.setWalls([{c:new __xr.THREE.Vector3(1.2,1.3,0),n:new __xr.THREE.Vector3(-1,0,0),along:new __xr.THREE.Vector3(0,0,1),half:3}])"); ok('靠近真牆，廣場淡掉', veil(0)); pg.evaluate('__xr.setWalls([])'); veil(1)
        btn('b-button'); pg.evaluate('look([.9,1.5,-.4],[.2,.2,-3.5])'); ok('按 B 回到教室重新找', step(pg) == 'cal' and veil(0) and not pg.evaluate('__xr.port.g.visible'))
        pg.evaluate('look([.9,1.5,-.4],real(0,.1,-.35))'); until(pg, 'fit'); W(300); btn('a-button'); ok('接回原來的步驟和廣場', step(pg) in ('find', 'open') and veil(1))
        pg.evaluate("__xr.renderer.xr.getSession().end()"); W(600); pg.uncheck('#manikin'); pg.click('#xr'); W(800); ok('不用假人時，廣場和以前一樣', step(pg) == 'place' and pg.evaluate('__xr.veil') == 1 and pg.evaluate('__xr.plaza.g.position.length()') == 0 and pg.evaluate('__xr.renderer.xr.getSession().environmentBlendMode') == 'opaque')
        pg.close()
    if MODE in ('all', 'hand'):
        # 徒手：直接碰、抓、拉、按，不用射線也不用手把
        pg = page(True); pg.check('#pRoom'); pg.evaluate("dev.primaryInputMode='hand'"); pg.click('#xr'); pg.evaluate(HELP); W = lambda ms=400: pg.wait_for_timeout(ms); W(600)
        pg.evaluate("""()=>{const T=__xr.THREE;window.H=dev.hands.right;window.R=()=>__xr.pointers.find(p=>p.src&&p.src.hand&&p.src.handedness==='right');
          window.pinch=v=>H.updatePinchValue(v);window.frames=n=>new Promise(r=>{const s=__xr.renderer.xr.getSession();const f=()=>n--?s.requestAnimationFrame(f):r();f();});
          window.put=async(what,to)=>{for(let i=0;i<4;i++){const c=R().hand[what],p=H.position;p.set(p.x+to[0]-c.x,p.y+to[1]-c.y,p.z+to[2]-c.z);await frames(3);}return R().hand[what].distanceTo(new T.Vector3(...to));};
          window.slide=async(what,a,b,n=12)=>{await put(what,a);const p=H.position,s=[p.x,p.y,p.z];for(let i=1;i<=n;i++){p.set(...s.map((v,j)=>v+(b[j]-a[j])*i/n));await frames(2);}};
          window.aim=(from,to)=>{const m=new T.Matrix4().lookAt(new T.Vector3(...from),new T.Vector3(...to),new T.Vector3(0,1,0)),q=new T.Quaternion().setFromRotationMatrix(m);H.quaternion.set(q.x,q.y,q.z,q.w);H.position.set(...from);};
          window.off3=(p,d)=>p.map((v,i)=>v+d[i]);look([0,1.6,0],[0,.2,-1.5]);aim([.2,1.1,-.2],[0,0,-1.5]);}""")
        W(); ok('看到雙手', pg.evaluate('R().hand.ok&&R().hand.g.visible')); ok('張開手不算握住', not pg.evaluate('R().hand.closed'))
        pg.evaluate('pinch(1)'); W(300); ok('捏合算握住', pg.evaluate('R().hand.closed')); pg.evaluate('pinch(0)'); W(300); ok('捏合可以放好傷者', step(pg) == 'tutTouch')
        r = pg.evaluate("""()=>{const T=__xr.THREE,mk=(c,ic)=>k=>{if(k==='wrist')return new T.Vector3();if(k.startsWith('thumb'))return new T.Vector3(.09,0,-.03);const f=k.startsWith('index')?ic:c;if(k.endsWith('metacarpal'))return new T.Vector3(0,0,-.03);if(k.endsWith('tip'))return new T.Vector3(0,0,-.03-f*.095);return new T.Vector3(0,0,-.095);};
          return [__xr.gripping(mk(.65,.7),false),__xr.gripping(mk(1.4,1.4),false),__xr.gripping(mk(.65,1.8),false)].map(g=>g.pinch||g.fist);}""")
        ok('握拳算、放鬆不算、只伸食指不算', r == [True, False, False], r)
        # 開頭練習：碰、抓、按
        W(600); pg.screenshot(path=OUT/'hand0_tut1.png'); pg.evaluate('put("tip",wpos(__xr.tutor.ball.g))'); until(pg, 'tutGrab'); ok('練習：碰', True)
        pg.evaluate('put("grasp",wpos(__xr.tutor.ball.g))'); W(); pg.evaluate('pinch(1)'); W(500); ok('練習：抓', pg.evaluate('R().held===__xr.tutor.ball')); pg.evaluate('pinch(0)'); until(pg, 'tutPush'); W(); pg.screenshot(path=OUT/'hand0_tut3.png')
        TB = lambda y: pg.evaluate("y=>__xr.tutor.push.g.localToWorld(new __xr.THREE.Vector3(0,y,0)).toArray()", y)
        pg.evaluate('([a,b])=>slide("tip",a,b)', [TB(.09), TB(.012)]); until(pg, 'safe'); ok('練習：按', True); pg.evaluate('__xr.RULE.breath=1.2'); W(); pg.evaluate('put("tip",[.3,1.1,-.2])')
        pg.evaluate('look([0,1.6,0],bpos(0,.2,-.3))'); scan(pg, False); until(pg, 'tap'); pg.evaluate('look([0,1.6,0],bpos(0,.2,-.3))'); W(); pg.screenshot(path=OUT/'hand0_tap.png')
        for i in (0, 1): pg.evaluate('i=>put("tip",wpos(__xr.shoulders[i]))', i); W(500)
        until(pg, 'breath'); ok('徒手拍兩側肩膀', True); until(pg, 'call'); pg.evaluate('look([0,1.6,0],wpos(__xr.port.people.find(p=>p.g.visible).g).map((v,i)=>i===1?1.3:v))'); pg.wait_for_function("__xr.step==='find'", timeout=60000)
        CAB = lambda x, y, z: pg.evaluate("p=>__xr.cab.g.localToWorld(new __xr.THREE.Vector3(...p)).toArray()", [x, y, z])
        pg.evaluate('p=>look(p,wpos(__xr.cab.g))', CAB(.1, .3, .75)); until(pg, 'open'); pg.evaluate('p=>put("tip",p)', CAB(.1, 0, .45)); W(); ok('手還沒碰到門不會開', step(pg) == 'open'); pg.screenshot(path=OUT/'hand1_door.png')
        pg.evaluate('p=>put("tip",p)', CAB(.1, 0, .24)); until(pg, 'take'); ok('碰一下箱門就打開', True)
        pg.evaluate('put("grasp",wpos(__xr.aed.hit))'); W(); ok('還沒握住不會拿起來', not pg.evaluate('!!R().held')); pg.evaluate('pinch(1)'); W(500); ok('握住就拿起 AED', pg.evaluate('R().held===__xr.aed')); pg.screenshot(path=OUT/'hand2_aed.png')
        # 手暫時離開鏡頭
        pg.evaluate('H.connected=false'); W(600); ok('手短暫看不到時 AED 不會掉', pg.evaluate('__xr.pointers.some(p=>p.held===__xr.aed)') and step(pg) == 'take'); pg.evaluate('H.connected=true;pinch(1)'); W(700); ok('手回來後還拿著', pg.evaluate('R().held===__xr.aed'))
        pg.evaluate('look(bpos(.95,.95,-.3),bpos(0,.1,-.35));put("grasp",bpos(.7,.35,-.5))'); W(700); pg.evaluate('pinch(0)'); until(pg, 'power'); W(); ok('張開手放下 AED', True)
        BT = lambda x, y, z: pg.evaluate("p=>__xr.aed.g.localToWorld(new __xr.THREE.Vector3(...p)).toArray()", [x, y, z])
        pg.evaluate('([a,b])=>slide("tip",a,b)', [BT(-.25, .085, -.066), BT(.2, .085, -.066)]); W(); ok('手從旁邊揮過不會誤按', step(pg) == 'power')
        pg.evaluate('([a,b])=>slide("tip",a,b)', [BT(.1, .16, -.066), BT(.1, .1, -.066)]); W(); ok('手指停在按鈕上方不算', step(pg) == 'power'); pg.screenshot(path=OUT/'hand3_power.png')
        pg.evaluate('([a,b])=>slide("tip",a,b)', [BT(.1, .13, -.066), BT(.1, .082, -.066)]); lookpads(pg); ok('食指按到底就開機', True)
        def pull(dx):
            pg.evaluate('put("grasp",bpos(.02,.24,-.3))'); W(); pg.evaluate('pinch(1)'); W(300); pg.evaluate('d=>slide("grasp",bpos(.02,.24,-.3),bpos(.02+d,.26,-.3))', dx); W(300)
        pull(.07); ok('抓住衣服', pg.evaluate('!!R().pull')); pg.evaluate('pinch(0)'); W(700); ok('拉一點就放開，衣服回去', step(pg) == 'shirt')
        pull(.2); until(pg, 'look'); pg.evaluate('pinch(0)'); ok('往旁邊拉開衣服', True); W(1200); pg.screenshot(path=OUT/'hand4_pads.png')
        def pad(i, to, stay=1000):
            pg.wait_for_function(f"__xr.P.get(__xr.pads[{i}]).state==='home'"); pg.evaluate(f'put("grasp",wpos(__xr.pads[{i}].g))'); W(); pg.evaluate('pinch(1)'); W(400); ok('捏起貼片', pg.evaluate(f'R().held===__xr.pads[{i}]'))
            # 移到胸口上方 20 公分，再往下貼；手指比貼片中心後面一點
            pg.evaluate("t=>{const p=tpos(t);return put('grasp',[p[0],p[1]+.2,p[2]]);}", to); W(300); pg.screenshot(path=OUT/f'hand5_hold{i}.png')
            pg.evaluate("t=>{const p=tpos(t),d=R().hand.dir;return put('grasp',[p[0]-d.x*.04,p[1]-d.y*.04,p[2]-d.z*.04]);}", to); W(stay)
        pad(0, 'left'); ok('貼錯位置會退回，不用放手', pg.evaluate('__xr.wrongs') == 1 and not pg.evaluate('!!R().held')); pg.evaluate('pinch(0)'); W(600)
        pad(0, 'right'); ok('停一下自動黏上', pg.evaluate('__xr.P.get(__xr.pads[0]).state') == 'on'); pg.evaluate('pinch(0)'); W(300); pg.screenshot(path=OUT/'hand6_one.png')
        pad(1, 'left'); ok('兩片貼好', step(pg) == 'analyze' and pg.evaluate('__xr.wrongs') == 1); pg.evaluate('pinch(0)'); ending(pg, True); ok('徒手完成電擊', pg.evaluate('__xr.touches') == 0); W(2500); pg.screenshot(path=OUT/'hand7_done.png')
        d = pg.evaluate('__xr.panel.btnHit.getWorldPosition(new __xr.THREE.Vector3()).distanceTo(__xr.camera.getWorldPosition(new __xr.THREE.Vector3()))'); ok('「再玩一次」手碰得到', d < .7, d)
        PB = lambda z: pg.evaluate("z=>__xr.panel.btn.localToWorld(new __xr.THREE.Vector3(0,0,z)).toArray()", z)
        pg.evaluate('([a,b])=>slide("tip",a,b)', [PB(.1), PB(-.02)]); W(); ok('手指按「再玩一次」', step(pg) == 'place'); pg.close()
    if MODE in ('all', 'near'):
        # 手把靠近直接操作：側邊鍵抓、碰門、前端按按鈕、拉衣服
        pg = page(True); pg.check('#pRoom'); pg.click('#xr'); pg.evaluate(HELP); W = lambda ms=400: pg.wait_for_timeout(ms); W(600)
        pg.evaluate("""()=>{window.sq=v=>dev.controllers.right.updateButtonValue('squeeze',v);window.at=p=>dev.controllers.right.position.set(...p);window.glide=async(a,b)=>{for(let i=0;i<=15;i++){at(a.map((v,j)=>v+(b[j]-v)*i/15));await new Promise(r=>setTimeout(r,40));}};look([0,1.6,0],[0,.2,-1.5]);aimAt([.2,1.1,-.2],[0,0,-1.5]);}""")
        W(); pg.evaluate('trig(1)'); W(250); pg.evaluate('trig(0)'); intro(pg, [0, 1.6, 0])
        L = lambda o, *q: pg.evaluate(f"q=>__xr.{o}.localToWorld(new __xr.THREE.Vector3(...q)).toArray()", list(q))
        pg.evaluate('p=>look(p,wpos(__xr.cab.g))', L('cab.g', .1, .3, .75)); until(pg, 'open'); pg.evaluate('([p,c])=>aimAt(p,c)', [L('cab.g', .1, 0, .24), L('cab.g', .1, 0, 0)]); until(pg, 'take'); ok('手把碰門就開', True)
        pg.evaluate('at(wpos(__xr.aed.hit))'); W(); pg.evaluate('sq(1)'); W(); ok('側邊鍵拿起 AED，箱子沒被搬動', pg.evaluate('__xr.pointers.some(p=>p.held===__xr.aed&&!p.moveCab)'))
        pg.evaluate('look(bpos(.95,.95,-.3),bpos(0,.1,-.35));aimAt(bpos(.8,.5,-.4),bpos(.6,.1,-.5))'); W(700); pg.evaluate('sq(0)'); until(pg, 'power'); W()
        pg.evaluate('([a,b])=>glide(a,b)', [L('aed.g', .1, .14, -.066), L('aed.g', .1, .07, -.066)]); lookpads(pg); ok('手把前端按開機', True)
        a, b2 = L('body.g', .02, .24, -.3), L('body.g', .22, .26, -.3); pg.evaluate('p=>at(p)', a); W(); pg.evaluate('trig(1)'); W(300); ok('靠近按扳機是抓住衣服，不是直接打開', step(pg) == 'shirt'); pg.evaluate('([a,b])=>glide(a,b)', [a, b2]); until(pg, 'look'); pg.evaluate('trig(0)'); ok('手把拉開衣服', True); W(1000)
        pg.evaluate('at(wpos(__xr.pads[0].g))'); W(); pg.evaluate('sq(1)'); W(); ok('側邊鍵拿起貼片', pg.evaluate('__xr.pointers.some(p=>p.held===__xr.pads[0])')); pg.evaluate("(()=>{const p=tpos('right');aimAt([p[0],p[1]+.1,p[2]+.001],p)})()"); W(1300); ok('手把也會自動黏上', pg.evaluate('__xr.P.get(__xr.pads[0]).state') == 'on'); pg.close()
    for M, PORT in (('exam', 8792), ('examweb', 8793)):
        if MODE not in ('all', M): continue
        # 考試：成績送到用假試算表執行的 gas/Code.gs
        import subprocess, urllib.request, json
        gas = subprocess.Popen(['node', str(pathlib.Path(__file__).parent / 'gas_mock.mjs'), str(PORT)]); G = f'http://127.0.0.1:{PORT}/'
        get = lambda u: urllib.request.urlopen(G + u, timeout=5).read(); rows = lambda: json.loads(get('rows'))[1:]
        def post(o): return json.loads(urllib.request.urlopen(urllib.request.Request(G, json.dumps(o).encode()), timeout=5).read())
        try:
            c = b.new_context(viewport={'width': 1100, 'height': 700}); c.route('**/js/config.js', lambda r: r.fulfill(content_type='text/javascript', body=f"export const GAS_URL='{G}';"))
            pg = c.new_page(); pg.on('pageerror', lambda e: ERR.append(str(e))); W = lambda ms=400: pg.wait_for_timeout(ms)
            if M == 'exam': pg.add_init_script(SETUP)
            pg.goto(URL); pg.wait_for_selector('body[data-ready]')
            def form(seat, name, code='aed119'):
                pg.check('#mExam'); pg.select_option('#xGrade', '一年'); pg.select_option('#xClass', '5 班'); pg.select_option('#xSeat', str(seat)); pg.fill('#xName', name); pg.fill('#xCode', code); pg.press('#xCode', 'Tab')
            S = lambda k: pg.evaluate("k=>{const r=__xr.exam.rows().find(r=>r.k===k);return [r.got,r.why]}", k)
            if M == 'exam':
                form(7, '測試生'); pg.wait_for_function("document.querySelector('#codeMsg').textContent==='代碼正確'"); ok('代碼核對', True); pg.click('#xr'); pg.evaluate(HELP); W(600)
                pg.evaluate('look([0,1.6,0],[0,.4,-1.5]);aimAt([.2,1.1,-.2],[0,0,-1.5])'); W(1200); pg.evaluate('trig(1)'); W(300); pg.evaluate('trig(0)'); until(pg, 'tutTouch'); pg.evaluate('__xr.endTut()'); until(pg, 'safe')
                at = pg.evaluate('bpos(.9,1.35,-.3)'); ok('考試不顯示箭頭', not pg.evaluate('__xr.arrow.visible')); W(900); pg.evaluate("aimAt(wpos(__xr.shoulders[0]),bpos(0,0,0))"); W(900); pg.evaluate('p=>aimAt([p[0],1,p[2]],[0,1,-3])', at); W(500)
                ok('沒看環境就碰傷者，扣一半', pg.evaluate("__xr.exam.m.safe.err") == 1); pg.evaluate('p=>look(p,bpos(0,.2,-.3))', at); W(1500); pg.screenshot(path=OUT/'exam0_start.png'); scan(pg, False); until(pg, 'tap'); ok('環境安全 5 分', S('safe')[0] == 5, S('safe'))
                pg.evaluate('p=>look(p,bpos(0,.2,-.3))', at); W(800); pg.screenshot(path=OUT/'exam1_tap.png'); ok('考試不標示肩膀位置', not pg.evaluate('__xr.hinted'))
                for i in (0, 1): pg.evaluate('i=>aimAt(wpos(__xr.shoulders[i]),bpos(0,0,0))', i); W(500)
                until(pg, 'breath'); ok('拍兩側 10 分', S('tap')[0] == 10); pg.wait_for_function('__xr.gaze>1.5', timeout=45000); pg.evaluate("lookYaw(2.5)"); pg.wait_for_function('__xr.exam.m.breath.err>0', timeout=30000); ok('看不到 5 秒扣分', pg.evaluate("__xr.exam.m.breath.err") == 1 and step(pg) == 'breath', S('breath'))
                pg.evaluate('p=>look(p,bpos(0,.2,-.3))', at); pg.wait_for_function('__xr.gaze>5.5', timeout=60000); ok('滿 5 秒還沒抬頭，不會自動過', step(pg) == 'breath'); pg.evaluate('p=>look(p,wpos(__xr.port.people[1].g).map((v,i)=>i===1?1.3:v))', at); pg.wait_for_function("__xr.step!=='breath'", timeout=20000)
                until(pg, 'find'); ok('5～10 秒內抬頭就過', S('breath')[0] == 5, S('breath')); ok('求救 10 分', S('call')[0] == 10); pg.evaluate("__xr.stuck=19.5"); W(1500); ok('卡住才出現提示', pg.evaluate('__xr.hinted&&__xr.arrow.visible')); pg.screenshot(path=OUT/'exam2_hint.png'); ok('看過提示記在拿 AED', pg.evaluate('__xr.exam.m.bring.hint'))
                pg.evaluate("__xr.jump('power')"); W(900); pg.screenshot(path=OUT/'exam3_power.png'); pg.evaluate('look(bpos(1,1.1,-.3),wpos(__xr.aed.powerHit));aimAt(bpos(.85,.6,-.4),wpos(__xr.aed.powerHit))'); W(500); pg.evaluate('trig(1)'); W(300); pg.evaluate('trig(0)'); until(pg, 'shirt'); ok('電源 5 分', S('power')[0] == 5)
                pg.evaluate("look(bpos(1,1.1,-.3),bpos(0,.1,-.35));__xr.jump('look')"); W(900); click = lambda: (pg.evaluate('trig(1)'), W(300))
                def pad(i, w):
                    pg.wait_for_function(f"__xr.P.get(__xr.pads[{i}]).state==='home'"); pg.evaluate(f'aimAt(bpos(.85,.6,-.4),wpos(__xr.pads[{i}].g))'); W(700); click(); pg.wait_for_function(f"__xr.P.get(__xr.pads[{i}]).state==='held'", timeout=20000)
                    pg.evaluate("t=>{const p=tpos(t);aimAt([p[0],p[1]+.1,p[2]+.001],p)}", w); W(900); pg.evaluate('trig(0)'); W(900)
                pad(0, 'left'); ok('貼錯扣一半，不顯示正確位置', pg.evaluate("__xr.exam.m.right.err===1&&!__xr.body.hints.right.visible"), S('right')); pg.screenshot(path=OUT/'exam4_wrong.png'); pad(0, 'right'); pad(1, 'left'); until(pg, 'analyze'); ok('貼片得分', S('right')[0] == 5 and S('left')[0] == 10)
                pg.evaluate('look(bpos(1,1.1,-.3),bpos(0,.1,-.35))'); W(500); pg.screenshot(path=OUT/'exam5_analyze.png'); scan(pg); pg.wait_for_function("__xr.step==='shock'", timeout=60000); pg.evaluate('look(bpos(1,1.1,-.3),wpos(__xr.aed.shockHit))'); W(400)
                def shock(): pg.evaluate('look(bpos(1,1.1,-.3),wpos(__xr.aed.shockHit));aimAt(bpos(.85,.6,-.4),wpos(__xr.aed.shockHit))'); W(500); pg.evaluate('trig(1)'); W(300); pg.evaluate('trig(0)'); W(300)
                shock(); ok('太早按扣分', S('clear2')[1].startswith('太早按'), S('clear2')); shock(); ok('錯兩次', pg.evaluate("__xr.exam.m.clear2.err") == 2); scan(pg); pg.wait_for_function('__xr.scan.ok', timeout=45000); shock(); until(pg, 'done')
                pg.wait_for_function('__xr.panel.btn.visible', timeout=60000); W(1500); pg.screenshot(path=OUT/'exam6_score.png'); r = rows(); ok('試算表一列', len(r) == 1 and r[0][2:5] == ['一年5班', 7, '測試生'] and r[0][6] == '是', r); ok('總分正確', r[0][5] == 5+10+5+10+2.5+5+5+5+10+10+0+5, r[0][5])
                pg.evaluate('__xr.panel.g.visible=true'); url = pg.evaluate("__xr.panel.g.children[0].material.map.image.toDataURL()"); import base64; (OUT/'exam7_sheet.png').write_bytes(base64.b64decode(url.split(',')[1]))
            else:
                pg.click('#mExam'); pg.click('#desk'); ok('沒填不能開始', '還沒填：班級、座號、姓名、考試代碼' in pg.inner_text('#msg')); form(3, '=1+1', 'xxxx'); pg.wait_for_function("document.querySelector('#codeMsg').textContent.includes('不對')"); pg.click('#desk'); ok('代碼不對不能開始', pg.is_visible('#start')); pg.screenshot(path=OUT/'exam8_form.png', full_page=True)
                form(3, '=1+1'); pg.wait_for_function("document.querySelector('#codeMsg').textContent==='代碼正確'"); pg.click('#desk'); W(500); get('down?on=1'); pg.mouse.move(600, 520); W(300); pg.mouse.click(600, 520); until(pg, 'safe'); W(500); pg.click('#back'); pg.wait_for_function("document.querySelector('#cInfo').textContent.includes('連不上')", timeout=30000)
                ok('中途離開也有成績單，斷網留在裝置', '0 分（未完成）' in pg.inner_text('#cTotal') and pg.is_visible('#queue') and rows() == []); ok('姓名座號清空給下一位', pg.input_value('#xName') == '' and pg.input_value('#xSeat') == ''); pg.screenshot(path=OUT/'exam9_card.png', full_page=True)
                get('down?on=0'); pg.reload(); pg.wait_for_selector('body[data-ready]'); pg.wait_for_function("document.querySelector('#queue').hidden", timeout=20000); r = rows(); ok('重開網頁自動補傳', len(r) == 1 and r[0][6] == '否' and r[0][5] == 0, r); ok('公式不會被執行', r[0][4] == "'=1+1"); ok('傳完就刪掉個資', pg.evaluate("localStorage.getItem('fa-xr-queue')") is None)
                rec = {'action': 'add', 'id': r[0][-1], 'code': 'aed119'}; ok('同一筆不會重複', post(rec).get('again') and len(rows()) == 1); ok('代碼錯不收', post({**rec, 'code': 'no'})['error'] == 'code'); ok('不提供讀取', b'\xe6\xb8\xac' not in get('') and post({'action': 'list', 'code': 'aed119'})['error'] == 'data')
                x = post({'action': 'add', 'id': '0'*36, 'code': 'aed119', 'at': 'bad', 'scores': {'safe': 999}}); ok('分數不能超過配分', x['ok'] and rows()[1][5] == 10, x)
                pg.check('#mPlay'); pg.click('#desk'); W(400); pg.mouse.click(600, 520); until(pg, 'safe'); ok('練習不評分', pg.evaluate('__xr.exam===null')); pg.click('#back'); W(500); ok('練習不上傳', len(rows()) == 2 and not pg.is_visible('#card'))
        finally: gas.terminate()
    if MODE in ('all', 'flow'):
        # 新流程的規則：提示框不跑、看不夠不過關、碰到傷者重來、太早按不行
        pg = page(True); pg.click('#xr'); pg.evaluate(HELP); W = lambda ms=400: pg.wait_for_timeout(ms); W(600); PP = lambda: pg.evaluate('wpos(__xr.panel.g)'); dist = lambda a, b: sum((x - y) ** 2 for x, y in zip(a, b)) ** .5
        ang = lambda: pg.evaluate('__xr.camera.getWorldDirection(new __xr.THREE.Vector3()).angleTo(__xr.panel.g.position.clone().sub(__xr.camera.getWorldPosition(new __xr.THREE.Vector3())))*57.3')
        pg.evaluate('look([0,1.6,0],[0,.4,-1.5]);aimAt([.2,1.1,-.2],[0,0,-1.5])'); W(1800); ok('提示框在正前方', pg.evaluate('Math.abs(wpos(__xr.panel.g)[0])') < .1, PP()); pg.evaluate('trig(1)'); W(300); pg.evaluate('trig(0)'); until(pg, 'tutTouch')
        pg.evaluate('look([0,1.6,0],[0,1.3,-1.5])'); W(3500); a = PP(); ok('提示框看得到', ang() < 25, ang()); pg.screenshot(path=OUT/'flow0_tut.png'); pg.evaluate('lookYaw(.5)'); W(1500); ok('稍微轉頭，提示框不動', dist(a, PP()) < .02, [a, PP()])
        pg.evaluate('lookYaw(1.8)'); W(400); ok('剛轉走也不會馬上追過來', dist(a, PP()) < .05); W(5000); ok('轉走超過一秒才移到新的正前方', dist(a, PP()) > .8 and ang() < 25, ang())
        pg.evaluate('look([0,1.6,0],bpos(0,.2,-.3));__xr.endTut()'); until(pg, 'safe'); y = pg.evaluate('__xr.scan.yaw'); W(2500); a = PP(); ok('全部語音載入', pg.evaluate('Object.keys(__xr.clips).length') == 14)
        pg.evaluate('y=>lookYaw(y+.95)', y); W(2500); ok('只看左邊不過關，提示框停在原地', step(pg) == 'safe' and dist(a, PP()) < .02); ok('箭頭指向右邊', pg.evaluate('__xr.arrow.visible')); pg.screenshot(path=OUT/'flow1_safe.png'); pg.evaluate('y=>lookYaw(y-.95)', y); until(pg, 'tap'); ok('左右都看過才過關', True)
        S = '[.9,1.35,-.3]'; at = pg.evaluate(f'bpos(...{S})'); pg.evaluate('p=>look(p,bpos(0,.2,-.3))', at); W(2500); pg.screenshot(path=OUT/'flow2_tap.png'); a = PP(); r = pg.evaluate("""()=>{const T=__xr.THREE,c=__xr.camera.getWorldPosition(new T.Vector3()),ray=new T.Raycaster(c,new T.Vector3(...bpos(0,.2,-.3)).sub(c).normalize());return ray.intersectObject(__xr.panel.g,true).length;}"""); ok('提示框不擋胸口', r == 0, r)
        pg.evaluate('aimAt(wpos(__xr.shoulders[0]),bpos(0,0,0))'); W(1200); ok('只拍一邊不過關', step(pg) == 'tap'); pg.evaluate('aimAt(wpos(__xr.shoulders[1]),bpos(0,0,0))'); until(pg, 'breath')
        pg.evaluate('y=>lookYaw(y+2)', y); W(2500); pg.evaluate('p=>look(p,bpos(0,.2,-.3))', at); W(3000); pg.screenshot(path=OUT/'flow3_breath.png'); ok('看不到 5 秒不過關', step(pg) == 'breath' and pg.evaluate('__xr.RULE.breath') == 10); pg.evaluate('__xr.RULE.breath=2'); pg.wait_for_function("__xr.step==='call'", timeout=90000)
        ok('還沒看路人就不會開口', pg.evaluate('__xr.said.length') == 0); pg.evaluate('p=>look(p,wpos(__xr.port.people[1].g).map((v,i)=>i===1?1.3:v))', at); pg.wait_for_function("__xr.said.includes('call')", timeout=45000); W(300); pg.screenshot(path=OUT/'flow4_call.png'); pg.wait_for_function("__xr.said.includes('aed')", timeout=60000); pg.screenshot(path=OUT/'flow5_aed.png'); until(pg, 'find')
        ok('三句依序說', pg.evaluate('__xr.said.join()') == 'call,press,aed'); bk = pg.evaluate('(()=>{const h=dev.position,b=bpos(0,0,-.3),c=wpos(__xr.cab.g),u=[b[0]-h.x,b[2]-h.z],v=[c[0]-h.x,c[2]-h.z];return (u[0]*v[0]+u[1]*v[1])/Math.hypot(...u)/Math.hypot(...v)})()'); ok('AED 真的在玩家後面', bk < -.2, bk); W(500); pg.screenshot(path=OUT/'flow6_find.png'); ok('箭頭指路', pg.evaluate('__xr.arrow.visible'))
        pg.evaluate('look([dev.position.x,1.6,dev.position.z],wpos(__xr.cab.g))'); until(pg, 'open'); W(1500); pg.screenshot(path=OUT/'flow7_cab.png')
        # 直接跳到分析
        pg.evaluate('p=>look(p,bpos(0,.1,-.35))', at); pg.evaluate("__xr.jump('analyze')"); W(300); c = pg.evaluate('bpos(0,.25,-.3)'); pg.evaluate('c=>both(c,[c[0],c[1]+.8,c[2]])', c); W(1500); ok('手還在胸口，先等手離開', not pg.evaluate('__xr.scan.clear') and pg.evaluate('__xr.touches') == 0)
        y = pg.evaluate('__xr.scan.yaw'); pg.evaluate('wide(.2)'); W(1200); pg.evaluate('y=>lookYaw(y+.9)', y); W(700); ok('沒張開手，左看右看不算', not pg.evaluate('__xr.scan.L||__xr.scan.arms')); pg.evaluate('y=>{lookYaw(y);wide(.6)}', y); pg.wait_for_function('__xr.scan.arms', timeout=60000); W(900); pg.screenshot(path=OUT/'flow8_arms.png')
        ok('要壓胸的路人退開了', pg.evaluate('Math.min(...__xr.port.people.map(p=>{const l=__xr.body.g.worldToLocal(p.g.getWorldPosition(new __xr.THREE.Vector3()));return Math.hypot(Math.max(0,Math.abs(l.x)-.3),Math.max(0,Math.abs(l.z)-.9))}))') > .3)
        pg.evaluate('c=>both(c,c)', c); pg.wait_for_function('__xr.touches===1', timeout=60000); ok('碰到傷者就重來', not pg.evaluate('__xr.scan.arms')); W(500); pg.screenshot(path=OUT/'flow9_touch.png'); pg.evaluate('wide(.6)'); W(900)
        scan(pg); pg.wait_for_function("__xr.step==='shock'", timeout=60000); pg.wait_for_function("__xr.said.at(-1)==='advise'", timeout=20000); ok('分析後建議電擊', pg.evaluate("__xr.said.includes('clear')&&__xr.said.includes('analyzing')"))
        def press(): pg.evaluate('look(bpos(1,1.1,-.3),wpos(__xr.aed.shockHit));aimAt(bpos(.85,.6,-.4),wpos(__xr.aed.shockHit))'); W(500); pg.evaluate('trig(1)'); W(300); pg.evaluate('trig(0)'); W(300)
        press(); ok('還沒確認不能按', step(pg) == 'shock' and pg.evaluate('__xr.early') == 1); pg.screenshot(path=OUT/'flowA_early.png'); scan(pg); pg.wait_for_function('__xr.scan.ok', timeout=45000); pg.evaluate('look(bpos(1,1.1,-.3),wpos(__xr.aed.shockHit))'); W(700); pg.screenshot(path=OUT/'flowB_shock.png'); press(); until(pg, 'done'); pg.wait_for_function("__xr.said.at(-1)==='cpr'", timeout=60000); ok('按下電擊鈕完成', True); W(2500); pg.screenshot(path=OUT/'flowC_done.png'); pg.close()
    if MODE in ('all', 'exit'):
        # 眼鏡裡離開：手把按住 X、徒手看掌心、結束畫面的按鈕
        pg = page(True); pg.check('#pRoom'); pg.click('#xr'); pg.evaluate(HELP); W = lambda ms=400: pg.wait_for_timeout(ms); W(600)
        X = lambda v: pg.evaluate("v=>dev.controllers.left.updateButtonValue('x-button',v)", v); asking = lambda: pg.evaluate('__xr.asking')
        pg.evaluate("dev.controllers.left.position.set(-.2,1.2,-.4);look([0,1.6,0],[0,.4,-1.5]);aimAt([.2,1.1,-.2],[0,0,-1.5])"); W()
        X(1); W(700); X(0); W(300); ok('短按 X 不會離開', not asking() and step(pg) == 'place')
        X(1); pg.wait_for_function('__xr.asking', timeout=20000); X(0); ok('按住 X 2 秒會先問', step(pg) == 'place'); W(500); pg.screenshot(path=OUT/'exit1_ask.png'); ok('問的時候提示框收起來', not pg.evaluate('__xr.panel.g.visible'))
        def click(o): pg.evaluate('o=>aimAt([.15,1.3,-.1],wpos(__xr.exit[o]))', o); W(500); pg.evaluate('trig(1)'); W(250); pg.evaluate('trig(0)'); W(300)
        pg.evaluate('aimAt([.2,1.1,-.2],[0,0,-1.5])'); W(); pg.evaluate('trig(1)'); W(250); pg.evaluate('trig(0)'); W(300); ok('問的時候按別的地方沒作用', asking() and step(pg) == 'place')
        click('noHit'); ok('繼續玩：接回原來的步驟', not asking() and step(pg) == 'place' and pg.evaluate('__xr.panel.g.visible'))
        X(1); pg.wait_for_function('__xr.asking', timeout=20000); X(0); click('yesHit'); W(600); ok('結束：回到網頁開始畫面', pg.is_visible('#start') and not pg.evaluate('!!__xr.renderer.xr.getSession()'))
        # 定位時 X 仍能點，按住則是離開
        pg.check('#manikin'); pg.click('#xr'); W(800); until(pg, 'cal'); X(1); W(300); X(0); W(300); ok('找假人時短按 X 沒有作用', step(pg) == 'cal' and not asking())
        X(1); pg.wait_for_function('__xr.asking', timeout=20000); X(0); W(400); ok('找假人時按住 X 會問', step(pg) == 'cal'); pg.evaluate('dev.quaternion.set(0,0,0,1)'); click('noHit'); ok('接回找假人', step(pg) == 'cal' and not asking())
        pg.evaluate("__xr.renderer.xr.getSession().end()"); W(600); pg.uncheck('#manikin')
        # 徒手
        pg.evaluate("dev.primaryInputMode='hand'"); pg.click('#xr'); W(1000)
        pg.evaluate('''()=>{const T=__xr.THREE;window.LH=()=>__xr.pointers.find(p=>p.src&&p.src.hand&&p.src.handedness==='left');window.RH=()=>__xr.pointers.find(p=>p.src&&p.src.hand&&p.src.handedness==='right');dev.hands.right.position.set(.4,1,-.2);
          window.palm=on=>{const h=dev.hands.left,q=new T.Quaternion();/* 手指朝上，掌心朝臉或朝外 */q.setFromEuler(new T.Euler(Math.PI/2,on?Math.PI:0,0,'YXZ'));h.quaternion.set(q.x,q.y,q.z,q.w);h.position.set(-.08,1.4,-.38);};look([0,1.6,0],[-.08,1.45,-.4]);palm(false);}'''); W(1500)
        ok('手背朝自己不會出現', not pg.evaluate('__xr.exit.tag.g.visible')); pg.evaluate('palm(true)'); W(1500); pg.screenshot(path=OUT/'exit2_palm.png'); ok('掌心朝自己，出現「離開」', pg.evaluate('__xr.exit.tag.g.visible')); ok('自己不會碰到', not asking())
        pg.evaluate('''async()=>{for(let i=0;i<5;i++){const a=RH().hand.tip,b=wpos(__xr.exit.tagHit),p=dev.hands.right.position;p.set(p.x+b[0]-a.x,p.y+b[1]-a.y,p.z+b[2]-a.z);await new Promise(r=>setTimeout(r,200));if(__xr.asking)break;}}'''); W(400); ok('右手碰一下就問', asking())
        pg.evaluate('''async()=>{const go=async p=>{for(let i=0;i<4;i++){const a=RH().hand.tip,h=dev.hands.right.position;h.set(h.x+p.x-a.x,h.y+p.y-a.y,h.z+p.z-a.z);await new Promise(r=>setTimeout(r,120));}};const L=z=>__xr.exit.yes.localToWorld(new __xr.THREE.Vector3(0,0,z));dev.hands.left.position.set(-.5,.9,-.1);await go(L(.09));for(let z=.08;z>-.03;z-=.01){const a=RH().hand.tip,p=L(z),h=dev.hands.right.position;h.set(h.x+p.x-a.x,h.y+p.y-a.y,h.z+p.z-a.z);await new Promise(r=>setTimeout(r,120));if(!__xr.asking)break;}}'''); W(700); ok('手指按「結束」', pg.is_visible('#start'))
        # 結束畫面
        pg.evaluate("dev.primaryInputMode='controller'"); pg.click('#xr'); W(800); pg.evaluate('look([0,1.6,0],[0,.4,-1.5]);aimAt([.2,1.1,-.2],[0,0,-1.5])'); W(); pg.evaluate('trig(1)'); W(300); pg.evaluate('trig(0)'); until(pg, 'tutTouch'); ok('平常沒有「結束遊戲」', not pg.evaluate('__xr.panel.btn2.visible'))
        pg.evaluate("__xr.jump('done')"); W(2000); pg.screenshot(path=OUT/'exit3_done.png'); pg.evaluate('aimAt([.2,1.3,-.05],wpos(__xr.panel.btn2Hit))'); W(500); pg.evaluate('trig(1)'); W(300); pg.evaluate('trig(0)'); W(700); ok('結束畫面按「結束遊戲」就離開', pg.is_visible('#start')); pg.close()
    ok('沒有程式錯誤', not errs, errs[:5]); b.close()
with sync_playwright() as p: run(p, sys.argv)
print(f'全部通過，共 {n} 項')
