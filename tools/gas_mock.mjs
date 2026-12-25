/* 測試用：用假的試算表執行真正的 gas/Code.gs。GET /rows 看結果，GET /down?on=1 模擬斷線。用法：node tools/gas_mock.mjs 埠號 */
import http from 'node:http';import vm from 'node:vm';import fs from 'node:fs';
const sheets={};
function sheet(){const d=[];const rng=(r,c,h=1,w=1)=>({setValues(v){v.forEach((row,i)=>row.forEach((x,j)=>{(d[r-1+i]??=[])[c-1+j]=x;}));return this;},setValue(v){return this.setValues([[v]]);},getValues:()=>Array.from({length:h},(_,i)=>Array.from({length:w},(_,j)=>d[r-1+i]?.[c-1+j]??'')),getDisplayValue:()=>String(d[r-1]?.[c-1]??''),setFontWeight(){return this;},setNumberFormat(){return this;}});
  return {d,getRange(a,b,h,w){if(typeof a==='string'){const m=a.match(/^([A-Z])(\d+)/);return rng(+m[2],m[1].charCodeAt(0)-64);}return rng(a,b,h,w);},getLastRow:()=>d.length,setFrozenRows(){}};}
const ss={getSheetByName:n=>sheets[n]||null,insertSheet:n=>sheets[n]=sheet()};
const ctx=vm.createContext({SpreadsheetApp:{getActiveSpreadsheet:()=>ss,flush(){}},LockService:{getScriptLock:()=>({waitLock(){},releaseLock(){}})},ContentService:{MimeType:{JSON:1},createTextOutput:t=>({t,setMimeType(){return this;}})}});
vm.runInContext(fs.readFileSync(new URL('../gas/Code.gs',import.meta.url),'utf8'),ctx);ctx.setup();ctx.setup();sheets['設定'].getRange('B1').setValue('Aed119');
let down=false;
http.createServer((q,r)=>{let b='';q.on('data',c=>b+=c).on('end',()=>{r.setHeader('Access-Control-Allow-Origin','*');
  if(q.url.startsWith('/down')){down=q.url.endsWith('1');return r.end();}if(q.url==='/rows')return r.end(JSON.stringify(sheets['成績'].d));
  if(down)return q.socket.destroy();r.end((q.method==='POST'?ctx.doPost({postData:{contents:b}}):ctx.doGet()).t);});}).listen(+process.argv[2],'127.0.0.1');
