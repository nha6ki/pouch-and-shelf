import {skus,trio,pouchDemand,quote} from './catalog';
const KEY='ps-browser-v1';
const today=(offset=0)=>new Date(Date.now()+32400000+offset*86400000).toISOString().slice(0,10);
function fresh(){
 const lots=[['A-01',14,12],['B-01',14,8],['C-01',7,1],['C-02',30,2],['D-00',7,1],['D-01',14,5],['E-01',14,6],['F-01',14,4]]
 .map(([lot,offset,on_hand])=>({sku:lot[0],lot,expiry:today(offset),on_hand,held:0,review:false,revision:1}));
 return {lots,orders:[],events:[],movements:[],counts:[],cartScope:crypto.randomUUID(),applied:[],pending:null};
}
let fallback;
function load(){
 if(fallback)return structuredClone(fallback);
 try{const old=sessionStorage.getItem(KEY);if(old)return JSON.parse(old)}catch{}
 const state=fresh();persist(state);return state;
}
function persist(s){
 try{sessionStorage.setItem(KEY,JSON.stringify(s))}catch{fallback=structuredClone(s)}
}
export function reset(){
 const state=load();
 try{for(const k of [KEY,'ps-cart:'+state.cartScope,'ps-insight'])sessionStorage.removeItem(k)}catch{}
 fallback=null;location.replace('./?lang='+document.documentElement.lang);
}
function event(s,ctx,kind,sku=null,id=null){
 if(!ctx||kind==='visit'&&s.events.some(e=>e.v===ctx.visit&&e.kind==='visit'))return;
 const {visit:v,channel,campaign,lang}=ctx;
 s.events.push({v,channel,campaign,lang,day:today(),kind,sku,id});
}
function refresh(s){
 s.day=today();
 s.lots.sort((a,b)=>a.sku.localeCompare(b.sku)||a.expiry.localeCompare(b.expiry)||a.lot.localeCompare(b.lot));
 for(const l of s.lots){
  l.expired=l.expiry<s.day;
  l.available=l.expired||l.review?0:l.on_hand-l.held;
 }
 s.rows=skus.map(sku=>{
  const r={sku,on_hand:0,held:0,available:0,expired:0,review:0};
  for(const l of s.lots.filter(l=>l.sku===sku)){
   for(const k of ['on_hand','held','available'])r[k]+=l[k];
   // Count each unavailable pouch once, even when a reserved lot expires.
   if(l.expired)r.expired+=l.on_hand-l.held;
   else if(l.review)r.review+=l.on_hand-l.held;
  }
  return r;
 });
 s.availableSets=Math.min(...s.rows.filter(r=>trio.includes(r.sku)).map(r=>r.available));
 for(const o of s.orders){
  const bad=o.allocations.filter(a=>a.expiry<s.day);
  o.blocked=o.status==='open'&&!!bad.length;
  o.canReplace=o.blocked&&s.rows.every(r=>r.available>=bad.filter(a=>a.sku===r.sku).reduce((sum,a)=>sum+a.qty,0));
 }
 return s;
}
function mutate(s,{key,action:a,attribution}){
 if(s.applied.includes(key))return;
 const reject=msg=>{throw new Error(msg)};
 const find=t=>s.lots.find(l=>l.lot===t.lot&&l.sku===t.sku);
 function move(l,kind,n,h,order_id=null){
  l.on_hand+=n;l.held+=h;l.revision++;
  s.movements.unshift({sku:l.sku,lot:l.lot,kind,delta_on_hand:n,delta_held:h,order_id,recorded_at:new Date().toISOString()});
  s.movements.length=Math.min(s.movements.length,50);refresh(s);
 }
 function allocate(o,sku,n,kind){
  for(const l of s.lots.filter(l=>l.sku===sku&&l.available)){
   const qty=Math.min(n,l.available);
   if(qty<=0)break;
   o.allocations.push({sku,lot:l.lot,expiry:l.expiry,qty});n-=qty;
   move(l,kind,0,qty,o.id);
  }
  if(n)reject('shortage');
 }
 if(a.kind==='order'){
  const receipt=quote(a.cart);
  if(!receipt.lines.length||receipt.lines.some(x=>!Number.isInteger(x.quantity)||x.quantity<1||x.quantity>100))reject('shortage');
  const o={id:key,receipt,allocations:[],status:'open'};
  for(const sku of skus)allocate(o,sku,pouchDemand(a.cart,sku),'reserve');
  s.orders.unshift(o);event(s,attribution,'order',null,key);
 }else if(a.kind==='receive'){
  let l=find(a);
  if(!skus.includes(a.sku)||!Number.isInteger(a.quantity)||a.quantity<1||a.quantity>100||!/^\d{4}-\d\d-\d\d$/.test(a.expiry)||!Number.isFinite(Date.parse(a.expiry))||new Date(a.expiry).toISOString().slice(0,10)!==a.expiry||!/^[A-Za-z0-9][A-Za-z0-9._-]{0,47}$/.test(a.lot))reject('lotInput');
  if(l&&l.expiry!==a.expiry)reject('lotDateConflict');
  if(!l){l={sku:a.sku,lot:a.lot,expiry:a.expiry,on_hand:0,held:0,revision:0,review:false};s.lots.push(l)}
  move(l,'receive',a.quantity,0);
 }else if(a.kind==='saveCount'){
  const l=find(a);
  if(!l||s.pending||!Number.isInteger(a.observed)||a.observed<0||a.observed>9999)reject('lotInput');
  s.pending={sku:l.sku,lot:l.lot,base:l.revision,observed:a.observed};
 }else if(a.kind==='syncCount'){
  const c=s.pending;if(!c)reject('closed');
  const l=find(c),result=c.base!==l.revision?'stale':c.observed<l.held?'belowHeld':'applied';
  s.counts.unshift({...c,result,prior:l.on_hand,held:l.held});s.counts=s.counts.slice(0,8);
  l.review=result!=='applied';move(l,l.review?'review':'count',l.review?0:c.observed-l.on_hand,0);
  s.pending=null;
 }else{
  const o=s.orders.find(o=>o.id===a.order);
  if(!o||o.status!=='open')reject('closed');
  if(a.kind==='reallocate'){
   if(!o.canReplace)reject('shortage');
   const bad=o.allocations.filter(l=>l.expiry<s.day);
   o.allocations=o.allocations.filter(l=>l.expiry>=s.day);
   for(const t of bad){move(find(t),'release',0,-t.qty,o.id);allocate(o,t.sku,t.qty,'reallocate')}
  }else{
   if(a.kind==='ship'&&o.blocked)reject('expired');
   if(!['ship','cancel'].includes(a.kind))reject('closed');
   o.status=a.kind==='ship'?'shipped':'cancelled';
   for(const t of o.allocations)move(find(t),a.kind,a.kind==='ship'?-t.qty:0,-t.qty,o.id);
  }
 }
 s.applied.push(key);
}
export async function demoRequest(path,opts={}){
 const s=refresh(load());
 const reply=(value,status=200)=>({ok:status===200,status,json:async()=>value});
 if(opts.body){
  const body=JSON.parse(opts.body);
  if(path==='/api/insights')event(s,body.context,body.kind,body.sku);
  else try{mutate(s,body)}catch(e){return reply({error:e.message},409)}
  refresh(s);persist(s);
 }
 return reply(s);
}
