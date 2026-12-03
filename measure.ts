import {demoRequest,reset} from "./store";
import type { Context } from "../src/measure";
let memory:Context|undefined;
let queue=Promise.resolve();
export function context():Context{
 if(memory)return memory;
 const q=new URLSearchParams(location.search);
 let stored="";
 try{stored=sessionStorage.getItem("ps-insight")||""}catch{}
 if(stored)try{const m=JSON.parse(stored);if(m?.visit)return memory=m}catch{}
 let lang=q.get("lang");
 if(!lang)try{lang=sessionStorage.getItem("ps-language")}catch{}
 const source=q.get("utm_source"),campaign=q.get("utm_campaign");
 memory={visit:crypto.randomUUID(),channel:source==="social"||source==="email"?source:source?"other":"direct",
 campaign:campaign==="guide"||campaign==="trio"?campaign:"none",lang:lang==="en"?"en":"ja"};
 try{sessionStorage.setItem("ps-insight",JSON.stringify(memory))}catch{}
 return memory;
}
export function track(kind:string,sku?:string){
 try{
  const body=JSON.stringify({context:context(),id:crypto.randomUUID(),kind,sku});
  queue=queue.then(async()=>{await demoRequest("/api/insights",{method:"POST",headers:{"Content-Type":"application/json"},body,keepalive:true,signal:AbortSignal.timeout(4000)})}).catch(()=>{});
 }catch{}
}
export async function beforeOrder(){
 await Promise.race([queue,new Promise(resolve=>setTimeout(resolve,800))]);
}
