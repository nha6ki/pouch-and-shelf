const byId=id=>document.getElementById(id);
const screens={
 shop:['A choice of textures','The guide groups six pouches by texture. Selecting gravy, jelly or loaf returns shoppers to the filtered store in their chosen language.','Explore the texture guide','The three-pouch tasting set'],
 cart:['Where the last pouch goes','Two trios and one single use all three salmon pouches. Both increase buttons are disabled. The cart adds ¥180 shipping once, bringing ¥1,058 of merchandise to ¥1,238.','Build this cart in the demo','One salmon and two tasting trios in the cart'],
 insights:['Separating orders from visits','This screenshot uses 1,200 simulated visits to demonstrate the funnel. In the demo, choose the store’s own activity to check how cancelling an order changes merchandise value.','Open store insights','Analytics dashboard with 1,200 simulated visits']
};
const replay=[
 [4,5,'The phone saves four offline.','Lot C-02 has four pouches and C-01 has one. The phone saves a count of four against revision 2 of C-02. The shop can still sell five trios.'],
 [3,3,'The shipment changes both lots.','The shop ships one pouch from C-01 and one from C-02. The first lot is empty. C-02 now has three pouches at revision 4.'],
 [3,0,'The store holds the lot for review.','The lot changed after the count. The store keeps three on hand and pauses new reservations. With no other salmon available, the trio is temporarily unavailable.'],
 [3,3,'Three trios are available again.','A fresh count confirms three pouches. The store lifts the hold and resumes sales without adding any physical stock.']
];
let view='cart',lang='en';
function select(key,val){
 document.querySelectorAll('[data-'+key+']').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset[key]===String(val))));
}
function render(){
 select('view',view);select('lang',lang);
 const [title,description,label,alt]=screens[view];
 const screen=byId('screen');
 screen.src='./'+view+'-'+lang+'.jpg';
 screen.alt=alt+' · '+(lang==='en'?'English':'Japanese');
 byId('view-title').textContent=title;
 byId('view-description').textContent=description;
 byId('try-view').textContent=label;
 byId('try-view').href=view==='shop'?'./guide-'+lang+'.html':(view==='insights'?'./insights.html':'./')+'?lang='+lang;
}
function step(i){
 select('step',i);
 const [n,sets,title,reason]=replay[i];
 byId('onhand').textContent=n;byId('sets').textContent=sets;
 byId('decision').textContent=title;byId('why').textContent=reason;
 const viz=byId('stockviz');
 viz.replaceChildren(...Array.from({length:5},(_,k)=>{const p=document.createElement('span');p.className=k<sets?'valid':i===2&&k<n?'hold':'';return p}));
}
for(const b of document.querySelectorAll('[data-step]'))b.onclick=()=>step(Number(b.dataset.step));
for(const b of document.querySelectorAll('[data-view]'))b.onclick=()=>{view=b.dataset.view;render()};
for(const b of document.querySelectorAll('[data-lang]'))b.onclick=()=>{lang=b.dataset.lang;render()};
byId('expand').onclick=()=>{const wide=byId('wide');wide.src=byId('screen').src;wide.alt=byId('screen').alt;byId('zoom').showModal()};
byId('zoom').onclick=e=>{if(e.target===byId('zoom'))byId('zoom').close()};
step(2);render();
