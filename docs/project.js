const byId=id=>document.getElementById(id);
const ja=document.documentElement.lang==='ja';
const screens=ja?{
 shop:['食感から商品を探す','選び方ガイドでは、6種類のパウチを食感別に紹介しています。グレービー、ゼリー、ローフのいずれかを選ぶと、表示言語を保ったまま該当商品だけをストアに表示します。','食感で選ぶガイドを見る','3種の食べ比べセットを紹介する商品一覧'],
 cart:['残り3袋をどう分けるか','食べ比べセット2組とサーモン単品1袋をカートに入れると、サーモンの在庫3袋を使い切り、どちらの数量も増やせなくなります。送料180円は注文ごとに1回だけかかり、商品代金1,058円と合わせて合計1,238円です。','ストアで同じ組み合わせを試す','サーモン単品1袋と食べ比べセット2組が入ったカート'],
 insights:['訪問から注文までを追う','画像は架空の訪問1,200件を使い、購入に至るまでの流れを示しています。デモで「この店舗の記録」を選ぶと、注文をキャンセルしたときに商品代金の合計がどう変わるかを確認できます。','ストア分析を開く','架空の訪問1,200件を使った分析画面']
}:{
 shop:['A choice of textures','The guide groups six pouches by texture. Selecting gravy, jelly or loaf returns shoppers to the filtered store in their chosen language.','Explore the texture guide','The three-pouch tasting set'],
 cart:['Where the last pouch goes','Two trios and a salmon single account for all three salmon pouches. Both increase buttons are disabled. The cart adds ¥180 shipping once, bringing ¥1,058 of merchandise to ¥1,238.','Build this cart in the demo','One salmon and two tasting trios in the cart'],
 insights:['Separating orders from visits','This screenshot uses 1,200 simulated visits to demonstrate the funnel. In the demo, choose the store’s own activity to check how cancelling an order changes merchandise value.','Open store insights','Analytics dashboard with 1,200 simulated visits']
};
const replay=ja?[
  [
    2,
    2,
    "棚にある2袋を記録",
    "サーモンのロットC-02を数え、2袋と仮保存します。この時点では帳簿を更新しません。"
  ],
  [
    2,
    4,
    "入荷で帳簿は4袋に",
    "同じロットに2袋入荷しました。帳簿は4袋に増えましたが、仮保存した記録は入荷前の2袋のままです。"
  ],
  [
    2,
    4,
    "古い記録で上書きせず、再計数を依頼",
    "仮保存の後に入荷があったため、帳簿は4袋のままです。数え直すまで、このロットは新しい注文に使いません。"
  ],
  [
    4,
    4,
    "4袋と確認し、保留を解除",
    "棚の4袋を数え直し、記録を反映します。帳簿の4袋と一致したので、このロットを再び注文に使えます。"
  ]
]:[
  [
    2,
    2,
    "Two pouches on the shelf",
    "A staff member counts two salmon pouches in lot C-02 and saves a draft. The stock record stays at two."
  ],
  [
    2,
    4,
    "The delivery brings the total to four",
    "Two more pouches arrive for the same lot. The store now records four, while the saved count still says two."
  ],
  [
    2,
    4,
    "The store flags the old count for review",
    "The delivery happened after the count. The store keeps four on record and pauses new reservations for this lot until someone checks the shelf."
  ],
  [
    4,
    4,
    "A fresh count clears the hold",
    "The new count confirms all four pouches. The store can use this lot for new orders again."
  ]
];
let view='cart',lang=ja?'ja':'en';
function select(key,val){
 document.querySelectorAll('button[data-'+key+']').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset[key]===String(val))));
}
function render(){
 select('view',view);select('lang',lang);
 const [title,description,label,alt]=screens[view];
 const screen=byId('screen');
 screen.src='./'+view+'-'+lang+'.jpg';
 screen.alt=alt+' · '+(ja?(lang==='en'?'英語版':'日本語版'):(lang==='en'?'English':'Japanese'));
 byId('view-title').textContent=title;
 byId('view-description').textContent=description;
 byId('try-view').textContent=label;
 byId('try-view').href=view==='shop'?'./guide-'+lang+'.html':view==='insights'?'./insights.html?lang='+lang+'&mode=sample':'./?lang='+lang;
}
function step(i){
 select('step',i);
 const [counted,onHand,title,reason]=replay[i];
 byId('counted').textContent=counted;
 byId('onhand').textContent=onHand;
 byId('decision').textContent=title;
 byId('why').textContent=reason;
 for(const id of ['counted','onhand']){
  const el=byId(id);
  el.nextElementSibling.replaceChildren(...Array.from({length:4},(_,k)=>{
   const part=document.createElement('i');
   if(k<Number(el.textContent))part.className=id==='counted'&&i===2?'hold':'valid';
   return part;
  }));
 }
}
for(const b of document.querySelectorAll('button[data-step]'))b.onclick=()=>step(Number(b.dataset.step));
for(const b of document.querySelectorAll('button[data-view]'))b.onclick=()=>{view=b.dataset.view;render()};
for(const b of document.querySelectorAll('button[data-lang]'))b.onclick=()=>{lang=b.dataset.lang;render()};
byId('expand').onclick=()=>{const wide=byId('wide');wide.src=byId('screen').src;wide.alt=byId('screen').alt;byId('zoom').showModal()};
byId('zoom').onclick=e=>{if(e.target===byId('zoom'))byId('zoom').close()};
step(0);render();
