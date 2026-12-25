/* 考試評分與成績上傳。配分與扣分方式：老師 2026-12-25 核可。
 * 每項：一次做對得滿分；錯一次或看過提示得一半；錯兩次以上 0 分；沒做到 0 分。用時只記錄，不扣分。 */
import {GAS_URL} from './config.js';
export const ITEMS=[['safe','環境安全',10],['tap','確認反應',10],['breath','評估呼吸 5～10 秒',10],['call','向路人求救',10],['bring','拿 AED 到傷者旁',5],['power','打開 AED 電源',5],
  ['shirt','露出胸口',5],['right','右側貼片',10],['left','左側貼片',10],['clear1','分析時遠離',10],['clear2','電擊前遠離',10],['press','按下電擊鈕',5]];
export const HINT_SEC=20;  /* 卡住幾秒才出現提示 */
export function makeExam(who,device){
  const m=Object.fromEntries(ITEMS.map(([k])=>[k,{err:0,hint:false,done:false,notes:[]}]));
  const got=(k,max)=>{const i=m[k];return !i.done||i.err>1?0:i.err||i.hint?max/2:max;};
  return {who,device,m,sent:false,status:'',
    err(k,note){m[k].err++;if(!m[k].notes.includes(note))m[k].notes.push(note);},
    hint(k){if(!m[k].done)m[k].hint=true;},pass(k){m[k].done=true;},
    rows:()=>ITEMS.map(([k,name,max])=>{const i=m[k];return {k,name,max,got:got(k,max),err:i.err,why:[...i.notes.map(t=>t+(i.err>1&&i.notes.length===1?` ${i.err} 次`:'')),...(i.hint?['看過提示']:[]),...(i.done?[]:['沒有完成'])].join('、')};}),
    total(){return this.rows().reduce((s,r)=>s+r.got,0);},
    record(sec){const rows=this.rows();return {id:crypto.randomUUID(),at:new Date().toISOString(),...who,device,finished:rows.every(r=>m[r.k].done),sec,total:this.total(),
      scores:Object.fromEntries(rows.map(r=>[r.k,r.got])),errors:rows.reduce((s,r)=>s+r.err,0),hints:rows.filter(r=>m[r.k].hint).length,why:rows.filter(r=>r.why).map(r=>`${r.name}：${r.why}`).join('；')};}};
}
/* ---------- 上傳：先存在這台裝置，成功才刪掉；網路斷了下次再補傳 ---------- */
const KEY='fa-xr-queue',load=()=>{try{return JSON.parse(localStorage.getItem(KEY))||[];}catch(e){return [];}};
const save=q=>{try{q.length?localStorage.setItem(KEY,JSON.stringify(q)):localStorage.removeItem(KEY);return true;}catch(e){return false;}};
export const waiting=()=>load().length;
async function post(o){  /* text/plain：GAS 不支援預檢請求 */
  const c=new AbortController(),t=setTimeout(()=>c.abort(),20000);
  try{const r=await fetch(GAS_URL,{method:'POST',headers:{'Content-Type':'text/plain;charset=utf-8'},body:JSON.stringify(o),signal:c.signal});if(!r.ok)throw 0;return await r.json();}finally{clearTimeout(t);}
}
/* 回傳 ok、code（代碼不對）、net（連不上）、none（還沒設定網址） */
export async function checkCode(code){if(!GAS_URL)return 'none';try{const r=await post({action:'check',code});return r.ok?'ok':r.error==='code'?'code':'net';}catch(e){return 'net';}}
let busy=Promise.resolve();
export function enqueue(rec){const q=load();q.push(rec);return save(q);}
/* code：現在填的考試代碼，會用來補傳之前代碼不對的成績 */
export function flush(code){return busy=busy.then(async()=>{
  if(!load().length)return 'ok';if(!GAS_URL)return 'none';let res='ok';
  for(const rec of load()){try{const r=await post({action:'add',...rec,code:code||rec.code});if(r.ok)save(load().filter(x=>x.id!==rec.id));else res=r.error==='code'?'code':'net';}catch(e){return 'net';}}
  return res;});}
export const STATUS={ok:'成績已上傳',code:'尚未上傳：考試代碼不對',net:'尚未上傳：連不上網路，成績先留在這台裝置',none:'尚未上傳：老師還沒設定上傳網址',busy:'成績上傳中…'};
