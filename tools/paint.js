/* 畫 assets/pz_*.webp（天空、海、石板地、房子、屋頂、花叢、遠島、石柱、漁夫的臉和胸口）。
 * 改了這裡的圖，要跑 python3 tools/paint.py 重新存檔。 */
const SKIN='#d99a6c',INK='#2c1a14',HAIR='#e6e2d8';
let seed=7;const rnd=()=>(seed=(seed*16807)%2147483647)/2147483647,rr=(a,b)=>a+(b-a)*rnd(),pickOf=a=>a[Math.floor(rnd()*a.length)];
function canvas(w,h,draw){seed=7;const c=document.createElement('canvas');c.width=w;c.height=h;draw(c.getContext('2d',{willReadFrequently:true}),w,h);return c;}
/* ---------- 筆觸 ---------- */
/* 不規則的一塊顏色 */
function blob(c,x,y,rx,ry,col,rot=0,n=9,rough=.22){c.fillStyle=col;c.beginPath();const p=[];for(let i=0;i<n;i++){const a=i/n*6.2832,k=1+rr(-rough,rough);const u=Math.cos(a)*rx*k,v=Math.sin(a)*ry*k;p.push([x+u*Math.cos(rot)-v*Math.sin(rot),y+u*Math.sin(rot)+v*Math.cos(rot)]);}
  for(let i=0;i<=n;i++){const a=p[i%n],b=p[(i+1)%n],mx=(a[0]+b[0])/2,my=(a[1]+b[1])/2;i?c.quadraticCurveTo(a[0],a[1],mx,my):c.moveTo(mx,my);}c.fill();}
/* 一叢花葉：先鋪暗底，再疊越來越亮的葉子，最後點花 */
function foliage(c,x,y,rx,ry,s,flowers){
  const n=Math.round(rx*ry/s/s*2.6),put=(cols,m,k,dy)=>{for(let i=0;i<m;i++){const a=rnd()*6.283,r=Math.sqrt(rnd())*k,px=x+Math.cos(a)*rx*r,py=y+Math.sin(a)*ry*r+dy;blob(c,px,py,s*rr(.55,1.05),s*rr(.28,.5),pickOf(cols),rnd()*6.28,6,.25);}};
  put(['#22391f','#2b4522','#2f3f2a'],n,1,s*.35);put(['#3f6a2c','#4a7a31','#386030'],n*1.1,.98,0);put(['#6b9c3a','#7fae42','#5e8f38'],n*.7,.9,-s*.3);put(['#b5cf5c','#d3dc78'],n*.22,.82,-s*.6);
  if(flowers)for(let i=0;i<n*.16*(flowers.n||1);i++){const a=rnd()*6.283,r=Math.sqrt(rnd())*.88,px=x+Math.cos(a)*rx*r,py=y+Math.sin(a)*ry*r-s*.3,q=s*rr(.55,.95),col=pickOf(flowers.c);for(let k=0;k<5;k++){const b=k*1.2566+a;blob(c,px+Math.cos(b)*q*.5,py+Math.sin(b)*q*.42,q*.42,q*.34,col,b,6,.12);}blob(c,px,py,q*.2,q*.2,'#e9a83a',0,6,.1);}
}
const PINK={c:['#f2a0b4','#e8688c','#f7c9d0'],n:1},WHITE={c:['#fdf6ec','#f6e9d6','#ffffff'],n:1},MIX={c:['#f2a0b4','#fdf6ec','#e8688c','#f08a4b'],n:1};

/* ---------- 房子正面：整面畫成一張圖，1 公尺＝P 像素 ---------- */
const P=190;
function facade(w,h,o){return canvas(Math.round(w*P),Math.round(h*P),(c,W,H)=>{
  c.fillStyle=o.wall;c.fillRect(0,0,W,H);const y0=m=>H-m*P;
  for(let i=0;i<w*h*7;i++)blob(c,rnd()*W,rnd()*H,rr(20,95),rr(9,40),pickOf(['rgba(255,250,232,.55)','rgba(222,196,152,.4)','rgba(236,215,178,.6)','rgba(205,176,132,.28)']),rr(-.3,.3),9,.35);
  /* 露出來的石塊：牆角、牆腳多，中間零星 */
  const brick=(x,y,bw,bh)=>{blob(c,x+bw/2,y+bh/2+3,bw*.55,bh*.6,'rgba(140,104,66,.75)',0,8,.06);const q=pickOf(['#ecd9b4','#e2caa0','#f2e3c4','#d9be93']);c.fillStyle=q;c.beginPath();c.roundRect(x+3,y+2,bw-6,bh-5,7);c.fill();c.fillStyle='rgba(255,249,228,.6)';c.beginPath();c.roundRect(x+6,y+4,bw*rr(.4,.85),5,3);c.fill();blob(c,x+bw*rr(.3,.7),y+bh*.65,bw*.25,bh*.16,'rgba(180,142,96,.35)',0,8,.3);};
  for(let y=0,r=0;y<H;y+=42,r++){const z=(H-y)/P;for(let x=-(r%2)*36;x<W;x+=rr(62,88)){const e=Math.min(x,W-x-60),p=z<.75?.95:e<70?.9:.1;if(rnd()<p)brick(x,y,rr(60,82),42);}}
  /* 簷下與轉角的陰影 */
  let g=c.createLinearGradient(0,0,0,P*.8);g.addColorStop(0,'rgba(96,66,84,.62)');g.addColorStop(.55,'rgba(120,84,90,.3)');g.addColorStop(1,'rgba(120,84,90,0)');c.fillStyle=g;c.fillRect(0,0,W,P*.8);
  g=c.createLinearGradient(0,y0(1.1),0,H);g.addColorStop(0,'rgba(120,80,70,0)');g.addColorStop(1,'rgba(110,72,66,.42)');c.fillStyle=g;c.fillRect(0,y0(1.1),W,P*1.1);
  /* 拱形門窗 */
  const arch=(x,yb,ww,hh)=>{const a=x*P,b=y0(yb),W2=ww*P/2,H2=hh*P;c.beginPath();c.moveTo(a-W2,b);c.lineTo(a-W2,b-H2);c.arc(a,b-H2,W2,Math.PI,0);c.lineTo(a+W2,b);c.closePath();};
  const frame=(x,yb,ww,hh)=>{const a=x*P,b=y0(yb),R0=ww*P/2,H2=hh*P,s=26;for(let u=0;u<9;u++){const t=Math.PI*(1+(u+.5)/9);c.save();c.translate(a+Math.cos(t)*(R0+s/2),b-H2+Math.sin(t)*(R0+s/2));c.rotate(t+Math.PI/2);brick(-R0*.2-3,-s/2-2,R0*.4+4,s+5);c.restore();}for(let y=b-H2,q=0;y<b-10;y+=36,q++)[-1,1].forEach(z=>brick(z<0?a-R0-s-(q%2)*9:a+R0-3,y,s+(q%2)*9+4,36));};
  const window_=(x,yb,ww,hh,shut)=>{frame(x,yb,ww,hh);arch(x,yb,ww,hh);c.fillStyle='#24405f';c.fill();c.save();c.clip();const a=x*P,b=y0(yb),W2=ww*P/2,H2=hh*P;const lit=rnd()<.45;g=c.createLinearGradient(0,b-H2-W2,0,b);g.addColorStop(0,lit?'#8a5a2c':'#1d3550');g.addColorStop(1,lit?'#f0b04e':'#4b86b4');c.fillStyle=g;c.fillRect(a-W2,b-H2-W2,W2*2,H2+W2);blob(c,a-W2*.35,b-H2*.75,W2*.3,H2*.42,'rgba(255,255,255,.22)',.4,8,.2);
      c.fillStyle='rgba(40,22,30,.42)';c.fillRect(a-W2,b-H2-W2,W2*2,W2*.55);c.fillStyle='#8a5b34';c.fillRect(a-4,b-H2-W2,8,H2+W2);c.fillRect(a-W2,b-H2*.55,W2*2,8);c.fillRect(a-W2,b-H2-2,W2*2,8);c.restore();arch(x,yb,ww,hh);c.strokeStyle='#5b3920';c.lineWidth=7;c.stroke();
      if(shut)[-1,1].forEach(z=>{const X=z<0?a-W2-26-W2*.95:a+W2+26,Y=b-H2-W2*.35,sw=W2*.95,sh=H2+W2*.35;c.fillStyle='#1f3c63';c.fillRect(X-3,Y-3,sw+6,sh+7);c.fillStyle=o.shutter;c.fillRect(X,Y,sw,sh);for(let q=Y+8;q<b-8;q+=15){c.fillStyle='rgba(20,34,70,.45)';c.fillRect(X+6,q,sw-12,4);c.fillStyle='rgba(190,222,250,.4)';c.fillRect(X+6,q+4,sw-12,3);}});
      /* 花台 */
      c.fillStyle='rgba(70,44,52,.4)';c.fillRect(a-W2-20,b+26,W2*2+48,24);c.fillStyle='#5b3920';c.fillRect(a-W2-24,b-4,W2*2+48,38);c.fillStyle='#9b6738';c.fillRect(a-W2-21,b-1,W2*2+42,14);c.fillStyle='#7f5230';c.fillRect(a-W2-21,b+15,W2*2+42,15);foliage(c,a,b-12,W2+30,26,12,pickOf([PINK,WHITE,MIX]));for(let q=0;q<4;q++)foliage(c,a+rr(-1,1)*(W2+14),b+rr(12,40),15,24,9,rnd()<.5?PINK:null);};
  const door=(x,ww,hh,col)=>{frame(x,0,ww,hh);arch(x,0,ww,hh);c.fillStyle=col;c.fill();c.save();c.clip();const a=x*P,W2=ww*P/2;for(let q=-3;q<=3;q++){c.fillStyle=q%2?'rgba(255,226,180,.12)':'rgba(20,10,20,.14)';c.fillRect(a+q*W2/3.2-W2/7,0,W2/3.5,H);c.fillStyle='rgba(28,14,18,.55)';c.fillRect(a+q*W2/3.2+W2/7,0,3,H);}[.35,1.45].forEach(z=>{c.fillStyle='#38302e';c.fillRect(a-W2,y0(z),W2*2,13);});g=c.createLinearGradient(0,y0(hh)-W2,0,y0(hh)+90);g.addColorStop(0,'rgba(24,10,26,.75)');g.addColorStop(1,'rgba(24,10,26,0)');c.fillStyle=g;c.fillRect(a-W2,y0(hh)-W2,W2*2,W2+90);c.restore();arch(x,0,ww,hh);c.strokeStyle='#432a1b';c.lineWidth=6;c.stroke();blob(c,a+W2*.62,y0(.95),8,8,'#e3b454',0,8,.1);c.fillStyle='#d9c199';c.fillRect(a-W2-34,H-26,W2*2+68,26);c.fillStyle='#fff3d2';c.fillRect(a-W2-34,H-26,W2*2+68,6);};
  o.doors.forEach(([x,ww,hh,col])=>door(x,ww,hh,col));o.wins.forEach(([x,y,ww,hh,s])=>window_(x,y,ww,hh,s));
  /* 垂下來的藤蔓 */
  o.vines.forEach(([x,len,ww,f])=>{const n=Math.round(len*5);for(let i=0;i<n;i++){const t=i/n;foliage(c,x*P+Math.sin(t*5+x)*18,t*len*P,ww*P*(1.05-t*.75)*rr(.8,1.15),P*.16,13,f);}});
});}
/* 臉的圖：正上方投影，1024 像素＝24 公分 */
const face=()=>canvas(1024,1024,c=>{
  const K=1024/.24,X=x=>512+x*K,Y=z=>512+z*K;c.fillStyle=SKIN;c.fillRect(0,0,1024,1024);c.lineCap=c.lineJoin='round';
  const soft=(x,z,rx,rz,col,b=16)=>{c.save();c.filter=`blur(${b}px)`;c.fillStyle=col;c.beginPath();c.ellipse(X(x),Y(z),rx*K,rz*K,0,0,7);c.fill();c.restore();};
  const line=(pts,w,col=INK)=>{c.strokeStyle=col;c.lineWidth=w;c.beginPath();pts.forEach(([x,z],i)=>{if(!i)c.moveTo(X(x),Y(z));else if(pts[i].length===4)c.quadraticCurveTo(X(pts[i][2]),Y(pts[i][3]),X(x),Y(z));else c.lineTo(X(x),Y(z));});c.stroke();};
  soft(0,-.045,.05,.014,'#e6ad80');[-1,1].forEach(s=>{
    soft(s*.07,.02,.018,.06,'#b87349',20);soft(s*.031,-.012,.017,.009,'#b8744c',9);soft(s*.042,.026,.016,.012,'#dd8a63',14);soft(s*.031,-.0035,.012,.005,'#e8b087',6);soft(s*.013,.012,.004,.018,'#bd7a50',7);
    line([[s*.0165,-.001],[s*.0465,-.003,s*.032,.0065]],9);line([[s*.0465,-.003],[s*.051,-.0055]],6);line([[s*.022,.0035],[s*.018,.0055]],3);line([[s*.035,.0035],[s*.036,.0065]],3);line([[s*.042,.0015],[s*.0445,.005]],3);  /* 闔上的眼 */
    line([[s*.019,-.0105],[s*.045,-.0105,s*.033,-.0155]],3.5,'#8d4f33');line([[s*.053,-.004],[s*.061,-.008]],3,'#a5633f');line([[s*.053,0],[s*.062,.001]],3,'#a5633f');line([[s*.022,.0085],[s*.036,.0105,s*.03,.0125]],3,'#a5633f');
    c.fillStyle=HAIR;c.strokeStyle='#6d655c';c.lineWidth=3.5;c.beginPath();c.moveTo(X(s*.012),Y(-.021));c.quadraticCurveTo(X(s*.03),Y(-.034),X(s*.054),Y(-.021));c.quadraticCurveTo(X(s*.034),Y(-.025),X(s*.013),Y(-.0145));c.closePath();c.fill();c.stroke();  /* 白眉 */
    line([[s*.018,.031],[s*.031,.047,s*.028,.036]],4,'#9c5a3a');line([[s*.0045,.034],[s*.012,.031,s*.01,.0355]],5,'#7c4029');});
  line([[-.004,-.024],[-.0035,-.016]],3.5,'#a5633f');line([[.004,-.024],[.0035,-.016]],3.5,'#a5633f');line([[-.03,-.047],[.03,-.047,0,-.0505]],3,'#b77449');line([[-.024,-.04],[.024,-.04,0,-.0425]],3,'#b77449');
  soft(0,.027,.006,.006,'#e9a27c',6);soft(0,.054,.013,.004,'#b9694e',4);line([[-.0145,.0505],[.0145,.0505,0,.0525]],7,'#5a2a1e');line([[-.008,.0585],[.008,.0585,0,.0605]],3.5,'#9c5a3a');
});
const chest=()=>canvas(2048,1024,c=>{  /* 橫的繞身體一圈（中間是胸口正中），直的從脖子到腰 */
  const X=th=>1024+th/Math.PI*1024,Y=z=>(z+.56)/.68*1024;c.fillStyle=SKIN;c.fillRect(0,0,2048,1024);c.lineCap='round';
  const curve=(a,w,col,b=0)=>{c.save();if(b)c.filter=`blur(${b}px)`;c.strokeStyle=col;c.lineWidth=w;c.beginPath();c.moveTo(X(a[0]),Y(a[1]));c.bezierCurveTo(X(a[2]),Y(a[3]),X(a[4]),Y(a[5]),X(a[6]),Y(a[7]));c.stroke();c.restore();};
  const soft='#bd7a50',ink='#96573a';curve([0,-.46,.03,-.4,-.03,-.3,0,-.13],26,soft,12);curve([0,-.43,.02,-.4,-.02,-.36,0,-.335],4,ink);
  [-1,1].forEach(s=>{
    curve([s*.06,-.325,s*.4,-.285,s*.85,-.3,s*1.12,-.385],34,soft,13);curve([s*.08,-.325,s*.4,-.29,s*.8,-.3,s*1.02,-.355],5,ink);  /* 胸肌下緣 */
    curve([s*.1,-.478,s*.35,-.492,s*.6,-.487,s*.95,-.5],26,soft,9);curve([s*.1,-.482,s*.35,-.496,s*.6,-.49,s*.9,-.502],4.5,ink);  /* 鎖骨 */
    [-.255,-.215].forEach((z,i)=>curve([s*(.62+i*.06),z,s*.8,z+.012,s*1,z+.004,s*1.2,z-.022],i?14:18,soft,8));curve([s*.4,-.24,s*.46,-.18,s*.42,-.12,s*.34,-.06],16,soft,9);
    curve([s*.09,-.225,s*.2,-.217,s*.28,-.219,s*.36,-.228],12,soft,6);curve([s*.09,-.165,s*.2,-.157,s*.28,-.159,s*.36,-.168],12,soft,6);
    curve([s*2.0,-.5,s*1.8,-.35,s*1.8,-.2,s*1.9,0],90,'#b06f48',36);
    c.fillStyle='#b5694c';c.beginPath();c.ellipse(X(s*.62),Y(-.348),17,15,0,0,7);c.fill();});
  curve([-.02,-.105,-.03,-.095,.03,-.095,.02,-.105],9,ink);curve([0,-.12,.01,-.11,.01,-.1,0,-.09],20,soft,6);
});

const sky=()=>canvas(4096,2048,(c,W)=>{const g=c.createLinearGradient(0,300,0,1060);g.addColorStop(0,'#1f6fd0');g.addColorStop(.55,'#4ba3ec');g.addColorStop(.88,'#a6dcf7');g.addColorStop(1,'#e2f4f6');c.fillStyle=g;c.fillRect(0,0,W,2048);
    const wrap=f=>[-W,0,W].forEach(o=>{const k=seed;c.save();c.translate(o,0);f();c.restore();if(o<W)seed=k;});
    for(let i=0;i<13;i++){const x=(i+rr(.1,.9))/13*W,y=rr(900,990),s=rr(.45,1.15);wrap(()=>{  /* 積雲：底平、頂上一球一球，陰影在下面 */
      const puffs=[];for(let k=0;k<26;k++){const u=rr(-1,1),top=(1-u*u)*rr(.25,1);puffs.push([x+u*210*s,y-top*150*s,rr(26,62)*s*(1.1-Math.abs(u)*.55)]);}
      puffs.forEach(([a,b,r])=>blob(c,a,b+r*.28,r*1.08,r,'#9fc3e6',0,11,.1));puffs.forEach(([a,b,r])=>blob(c,a,b,r,r*.92,'#d9eafa',0,11,.1));puffs.forEach(([a,b,r])=>blob(c,a-r*.12,b-r*.2,r*.78,r*.68,'#ffffff',0,11,.12));
      c.fillStyle='rgba(190,220,243,.55)';c.fillRect(x-230*s,y+18*s,460*s,10*s);});}
    for(let i=0;i<26;i++){const x=rnd()*W,y=rr(420,800),w=rr(90,330);wrap(()=>{for(let k=0;k<4;k++)blob(c,x+rr(-.4,.4)*w,y+rr(-9,9),w*rr(.2,.5),rr(3,8),'rgba(255,255,255,.5)',-.05,9,.3);});}});
const sea=()=>canvas(1024,1024,(c,W)=>{c.fillStyle='#1b74b8';c.fillRect(0,0,W,W);for(let i=0;i<900;i++){const x=rnd()*W,y=rnd()*W,w=rr(14,70),col=pickOf(['#2489cc','#1766a8','#2f9ad6','#3fb0dc','#155c9a']);[-W,0,W].forEach(o=>blob(c,x+o,y,w,rr(3,8),col,0,8,.3));}for(let i=0;i<170;i++)blob(c,rnd()*W,rnd()*W,rr(5,18),rr(1.5,3),pickOf(['#d8f3fa','#ffffff','#9fdcee']),0,7,.3);});
/* 石板地：影子直接畫在地上 */
function ground(R,shades){
  const S=4096,k=S/2/R,cols=['#ecd7ac','#e6cd9c','#f1dfba','#dfc392','#e9d2a8','#d9bd8e','#f3e3c3','#e3c79b'];
  const cv=canvas(S,S,c=>{c.fillStyle='#a5835a';c.fillRect(0,0,S,S);c.translate(S/2,S/2);let r=0,i=0;
    while(r<R*1.02){const w=(r<2.4?.27:.36)*rr(.88,1.14);let a=rnd();const end=a+6.2832;
      while(a<end-.001){let da=w*rr(1,1.75)/(r+w*.6);if(end-a-da<w*.7/(r+w*.6))da=end-a;da=Math.min(da,1.4);const g=.011/(r+w*.5),j=()=>rr(-.012,.012);
        const q=(aa,rad)=>[Math.cos(aa)*rad*k,Math.sin(aa)*rad*k],in0=r+.012,out0=r+w-.012,m=5,pts=[];for(let u=0;u<=m;u++)pts.push(q(a+g+(da-2*g)*u/m,out0+j()));for(let u=m;u>=0;u--)pts.push(q(a+g+(da-2*g)*u/m,in0+j()));
        const path=()=>{c.beginPath();const n=pts.length;for(let u=0;u<=n;u++){const A=pts[u%n],B=pts[(u+1)%n];const mx=A[0]*.5+B[0]*.5,my=A[1]*.5+B[1]*.5;u?c.quadraticCurveTo(A[0],A[1],mx,my):c.moveTo(mx,my);}c.closePath();};
        path();c.fillStyle=pickOf(cols);c.fill();c.save();c.clip();const [cx,cy]=q(a+da/2,r+w/2);
        for(let u=0;u<3;u++)blob(c,cx+rr(-.4,.4)*w*k*1.3,cy+rr(-.4,.4)*w*k,w*k*rr(.25,.55),w*k*rr(.1,.26),pickOf(['rgba(255,244,214,.5)','rgba(196,156,104,.32)','rgba(214,178,128,.4)']),a+1.57+rr(-.3,.3),8,.3);
        if(rnd()<.2){c.strokeStyle='rgba(120,86,54,.5)';c.lineWidth=2;c.beginPath();c.moveTo(cx+rr(-30,30),cy+rr(-30,30));c.lineTo(cx+rr(-14,14),cy+rr(-14,14));c.lineTo(cx+rr(-30,30),cy+rr(-30,30));c.stroke();}
        c.restore();path();c.strokeStyle='rgba(116,82,50,.5)';c.lineWidth=2.2;c.stroke();a+=da;}
      r+=w;i++;}
    /* 影子：帶紫褐色，邊緣像樹影 */
    c.globalCompositeOperation='multiply';const P=(deg,rad)=>{const a=deg*Math.PI/180;return [Math.sin(a)*rad*k,-Math.cos(a)*rad*k,a];};
    for(const [deg,rad,w,d] of shades){const [x,y,a]=P(deg,rad);c.save();c.translate(x,y);c.rotate(a);  /* 往房子那邊拖過去的影子，靠廣場這邊只露一點 */
      c.filter='blur(5px)';for(const [q,col] of [[1,'#e2c6ae'],[.8,'#d6b49e']]){for(let u=0,n=Math.max(3,Math.round(w*2.2));u<n;u++)blob(c,((u+.5)/n-.5)*w*q*k,(-d*.55+rr(-.08,.1)*d)*k,w/n*.85*k,d*.8*q*k,col==='#e2c6ae'?'rgba(214,176,150,.55)':'rgba(190,146,126,.5)',0,9,.2);}c.filter='none';c.restore();}
    for(let i=0;i<260;i++){const [x,y]=P(rnd()*360,rr(5.4,R));blob(c,x,y,rr(.05,.24)*k,rr(.03,.12)*k,'#d8b498',rnd()*3,8,.35);}
    c.globalCompositeOperation='source-over';
    for(let i=0;i<150;i++){const [x,y]=P(rnd()*360,rr(8.6,R-.4));foliage(c,x,y,rr(.05,.16)*k,rr(.03,.07)*k,7);}});
  return cv;
}
const roof=()=>canvas(1024,384,(c,W,H)=>{c.fillStyle='#1d3f78';c.fillRect(0,0,W,H);for(let r=0;r<7;r++)for(let i=-1;i<17;i++){const x=(i+(r%2)*.5)*64,y=r*56-8,q=pickOf(['#2f66b3','#3a77c4','#2a5ba4','#4586cf','#356fbb']);c.fillStyle='#152f5e';c.beginPath();c.roundRect(x+1,y,62,74,[4,4,26,26]);c.fill();c.fillStyle=q;c.beginPath();c.roundRect(x+4,y,56,68,[4,4,24,24]);c.fill();blob(c,x+24,y+46,14,8,'rgba(150,200,245,.55)',.2,8,.3);c.fillStyle='rgba(16,30,70,.35)';c.fillRect(x+4,y,56,13);}});
const kinds=[
    {h:5.6,wall:'#f1e2c3',shutter:'#3f76bd',doors:[[1.35,1.05,1.7,'#7a4a28']],wins:[[3.1,1.05,.78,.85,1],[4.75,1.05,.7,.8,0],[1.3,3.2,.72,.8,1],[2.95,3.2,.72,.8,1],[4.6,3.2,.72,.8,1]],vines:[[.25,3.4,.34,WHITE],[5.5,2.2,.3,PINK]]},
    {h:6.7,wall:'#eed9b6',shutter:'#3a69ab',doors:[[4.25,1.15,1.75,'#2f5f9c']],wins:[[1.1,1.05,.78,.85,1],[2.7,1.05,.72,.8,0],[1.2,3.15,.75,.85,1],[2.9,3.15,.75,.85,1],[4.6,3.15,.75,.85,1],[1.9,5.05,.6,.55,0],[3.9,5.05,.6,.55,0]],vines:[[5.45,4.4,.36,MIX],[2.05,1.5,.42,null]]},
    {h:5.1,wall:'#f5e8cf',shutter:'#4a83c6',doors:[[2.85,1.3,1.8,'#6b3f24']],wins:[[1,1.05,.72,.8,0],[4.7,1.05,.72,.8,0],[1.2,3.05,.78,.75,1],[4.5,3.05,.78,.75,1],[2.85,3.05,.8,.75,0]],vines:[[.4,2,.42,PINK],[3.7,1.1,.7,WHITE],[5.4,3,.34,null]]}];
const bush=f=>canvas(768,512,c=>{for(let i=0;i<9;i++)foliage(c,384+rr(-230,230),330+rr(-90,60),rr(90,140),rr(70,110),21,f);foliage(c,384,400,330,90,22,f);});
const far=()=>canvas(4096,512,(c,W,H)=>{const hill=(x,w,h,cols,cliff)=>{blob(c,x,H,w,h,cols[0],0,14,.07);for(let i=0;i<w*h/900;i++){const u=rr(-.95,.95),v=rnd();blob(c,x+u*w,H-(1-u*u)**.6*h*v*.95,rr(10,34),rr(6,18),pickOf(cols),rr(-.4,.4),8,.3);}if(cliff)for(let i=0;i<70;i++){const u=rr(-.92,.92);blob(c,x+u*w,H-rr(0,.34)*h*(1-u*u),rr(6,16),rr(18,46),pickOf(['#c9b69c','#a8947f','#e6d6ba','#8b7b70']),rr(-.15,.15),8,.3);}};
    [[300,520,120],[1300,620,150],[2900,700,130],[3800,460,160]].forEach(([x,w,h])=>hill(x,w,h,['#8fb7cf','#9cc3d6','#86adc6','#a9cddb']));hill(1950,330,210,['#5f8f4a','#75a452','#4c7a42','#8db95e'],1);hill(2420,250,110,['#6d9a57','#80ab60','#5a8750'],1);
    const lx=1990,ly=H-190;c.fillStyle='#d9cbb4';c.beginPath();c.moveTo(lx-26,ly);c.lineTo(lx-17,ly-190);c.lineTo(lx+17,ly-190);c.lineTo(lx+26,ly);c.fill();c.fillStyle='#fffaf0';c.beginPath();c.moveTo(lx-26,ly);c.lineTo(lx-17,ly-190);c.lineTo(lx+5,ly-190);c.lineTo(lx+9,ly);c.fill();c.fillStyle='#4a3a38';c.fillRect(lx-25,ly-196,50,8);c.fillStyle='#ffdf8a';c.fillRect(lx-14,ly-226,28,31);c.fillStyle='#c4452f';c.beginPath();c.moveTo(lx-22,ly-225);c.lineTo(lx,ly-262);c.lineTo(lx+22,ly-225);c.fill();foliage(c,lx-46,ly+8,40,20,11);foliage(c,lx+50,ly+14,44,18,11);});
const pillar=()=>canvas(330,1150,(c,W,H)=>{c.fillStyle='#a5835a';c.fillRect(0,0,W,H);for(let y=0,r=0;y<H;y+=115,r++){const cut=r%2?W*.36:W*.62;[[0,cut],[cut,W-cut]].forEach(([x,w])=>{c.fillStyle=pickOf(['#eddab6','#e4cda3','#f2e4c6','#dcc297']);c.beginPath();c.roundRect(x+4,y+4,w-8,107,12);c.fill();for(let i=0;i<5;i++)blob(c,x+rr(.2,.8)*w,y+rr(25,90),rr(14,40),rr(6,16),pickOf(['rgba(255,249,228,.6)','rgba(190,150,102,.4)','rgba(214,180,132,.45)']),rr(-.3,.3),8,.3);c.strokeStyle='rgba(116,82,50,.6)';c.lineWidth=3;c.stroke();});}const q=c.createLinearGradient(0,H*.75,0,H);q.addColorStop(0,'rgba(110,72,66,0)');q.addColorStop(1,'rgba(110,72,66,.4)');c.fillStyle=q;c.fillRect(0,0,W,H);});
/* 和 js/plaza.js 的 CARDS 相同，用來決定影子位置 */
const CARDS=[['pl_fruit',15,7.7,5,858/548,1],['pl_pottery',57,8.3,5.6,996/952,1],['pl_fish',-96,7.7,4.5,1120/742,1],['pl_board',100,8,2,890/920,1],['pl_pottery',148,8.4,5.6,996/952,-1],['pl_fruit',-134,7.9,5,858/548,-1],
    ['pl_pot2',36.5,7.2,.8,372/435,1],['pl_pot2',84,7.5,.85,372/435,-1],['pl_pot2',88.5,7.9,.75,372/435,1],['pl_pot2',-10,7.8,.8,372/435,1],['pl_pot2',122,7.8,.8,372/435,1],['pl_pot2',171,7.4,.85,372/435,-1],['pl_pot2',205,7.6,.8,372/435,1],['pl_pot2',-117,7.4,.75,372/435,1],['pl_pot2',-160.5,7.5,.75,372/435,-1]];
const shades=[...CARDS.map(([,a,r,w])=>[a,r,w*1.05,w>1.5?.85:.32]),...[8,33,58,83,108,133,158,183,208,233].map(a=>[a,11.7,5.6,.75]),[188,7.9,2,.4],[37,8.5,1.8,.4],[-14,8.6,1.7,.4],[222,8.4,1.9,.4]];
export const ART={sky:[sky,.82],sea:[sea,.82],ground:[()=>ground(12.4,shades),.8],roof:[roof,.85],house0:[()=>facade(5.7,5.6,kinds[0]),.86],house1:[()=>facade(5.7,6.7,kinds[1]),.86],house2:[()=>facade(5.7,5.1,kinds[2]),.86],bush0:[()=>bush(WHITE),.85],bush1:[()=>bush(PINK),.85],bush2:[()=>bush(MIX),.85],far:[far,.85],pillar:[pillar,.86],face:[face,.92],chest:[chest,.9]};
