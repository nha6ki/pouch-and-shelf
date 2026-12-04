const assert=require('node:assert/strict'),fs=require('node:fs');
const ts=require((process.env.PS_MODULES||'./node_modules')+'/typescript');
const cache={};
function direct(name){
 const out={};
 const compiled=ts.transpileModule(fs.readFileSync('./'+name+'.ts','utf8'),{compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.CommonJS}}).outputText;
 new Function('exports','require',compiled)(out,key=>cache[key]);return out;
}
cache['./catalog']=direct('catalog');
const {demoRequest}=direct('store');
let memory=new Map();
global.sessionStorage={getItem:k=>memory.get(k),setItem:(k,v)=>memory.set(k,v)};
const get=async()=> (await demoRequest('/api/demo')).json();
const post=async(action,key=crypto.randomUUID())=>(await demoRequest('/api/demo',{body:JSON.stringify({key,action,attribution:{visit:'test'}})})).json();
(async()=>{
 const initial=await get();
 assert.equal(initial.availableSets,3);
 assert.deepEqual(initial.rows.map(r=>[r.on_hand,r.available]),[[12,12],[8,8],[3,3],[6,6],[6,6],[4,4]]);
 const breakdown=r=>[r.on_hand,r.held,r.expired,r.review,r.available];
 const order={kind:'order',cart:{C:1,set:2}};
 let state=await post(order,'one');
 assert.deepEqual(breakdown(state.rows[2]),[3,3,0,0,0]);
 assert.equal(state.availableSets,0);
 assert.equal(state.orders[0].receipt.total,1238);
 assert.deepEqual(state.orders[0].allocations.filter(a=>a.sku==='C').map(a=>a.qty),[1,2]);
 assert.equal((await post(order,'one')).orders.length,1);
 const before=await get();
 assert.equal((await post({kind:'order',cart:{A:1,C:1}})).error,'shortage');
 assert.deepEqual(await get(),before);
 assert.equal((await post({kind:'cancel',order:'one'})).availableSets,3);
 assert.equal((await post({kind:'ship',order:'one'})).error,'closed');
 await post({kind:'order',cart:{C:2}},'two');
 state=await post({kind:'ship',order:'two'});
 assert.equal(state.rows[2].on_hand,1);
 const lot={sku:'C',lot:'C-02'};
 await post({kind:'saveCount',...lot,observed:1});
 await post({kind:'receive',...lot,quantity:2,expiry:state.lots.find(l=>l.lot==='C-02').expiry});
 state=await post({kind:'syncCount'});
 assert.equal(state.availableSets,0);assert.equal(state.rows[2].on_hand,3);
 await post({kind:'saveCount',...lot,observed:3});
 state=await post({kind:'syncCount'});
 assert.equal(state.availableSets,3);
 const first=memory;memory=new Map();
 assert.equal((await get()).orders.length,0);
 // Replay the case study in the fresh store, tracking only salmon lot C-02.
 const c02=s=>s.lots.find(l=>l.lot==='C-02');
 state=await post({kind:'saveCount',...lot,observed:2});
 assert.deepEqual([state.pending.observed,c02(state).on_hand],[2,2]);
 state=await post({kind:'receive',...lot,quantity:2,expiry:c02(state).expiry});
 assert.deepEqual([state.pending.observed,c02(state).on_hand],[2,4]);
 state=await post({kind:'syncCount'});
 assert.deepEqual([state.counts[0].result,c02(state).on_hand,c02(state).available],['stale',4,0]);
 assert.deepEqual(breakdown(state.rows[2]),[5,0,0,4,1]);
 await post({kind:'saveCount',...lot,observed:4});
 state=await post({kind:'syncCount'});
 assert.deepEqual([state.counts[0].result,c02(state).on_hand,c02(state).available],['applied',4,4]);
 // The expiry day is inclusive in Japan. A held pouch must not be deducted twice.
 const now=Date.now;
 try{
  memory=new Map();
  const start=Date.parse('2026-12-04T00:00:00+09:00');
  Date.now=()=>start;
  await get();
  Date.now=()=>start+8*86400000-1;
  state=await get();
  assert.deepEqual(state.rows.slice(2,4).map(breakdown),[[3,0,0,0,3],[6,0,0,0,6]]);
  await post({kind:'order',cart:{C:1}},'held');
  Date.now=()=>start+8*86400000;
  state=await get();
  assert.deepEqual(state.rows.slice(2,4).map(breakdown),[[3,1,0,0,2],[6,0,1,0,5]]);
  state=await post({kind:'cancel',order:'held'});
  assert.deepEqual(breakdown(state.rows[2]),[3,0,1,0,2]);
 }finally{Date.now=now}
 memory=first;assert.equal((await get()).orders.length,2);
 console.log('PASS stock breakdown, expiry, shared inventory, pricing, lot allocation, duplicate prevention, rollback, cancel, shipment, count conflict, recount and separate stores');
})().catch(e=>{console.error(e);process.exitCode=1});
