const byId=id=>document.getElementById(id);
const ja=document.documentElement.lang==='ja';
const screens=ja?{
 shop:['食感から商品を探す','選び方ガイドでは、6種類のパウチを食感別に紹介しています。グレービー、ゼリー、ローフのいずれかを選ぶと、表示言語を保ったまま該当商品だけをストアに表示します。','食感で選ぶガイドを見る','3種の食べ比べセットを紹介する商品一覧'],
 cart:['残り3袋をどう分けるか','食べ比べセット2組と単品1袋をカートに入れると、サーモンの在庫3袋を使い切り、どちらの数量も増やせなくなります。送料180円は注文ごとに1回だけかかり、商品代金1,058円と合わせて合計1,238円です。','ストアで同じ組み合わせを試す','サーモン単品1袋と食べ比べセット2組が入ったカート'],
 insights:['訪問から注文までを追う','画像は架空の訪問1,200件を使い、購入に至るまでの流れを示しています。デモで「この店舗の記録」を選ぶと、注文をキャンセルしたときに商品代金の合計がどう変わるかを確認できます。','ストア分析を開く','架空の訪問1,200件を使った分析画面']
}:{
 shop:['A choice of textures','The guide groups six pouches by texture. Selecting gravy, jelly or loaf returns shoppers to the filtered store in their chosen language.','Explore the texture guide','The three-pouch tasting set'],
 cart:['Where the last pouch goes','Two trios and one single use all three salmon pouches. Both increase buttons are disabled. The cart adds ¥180 shipping once, bringing ¥1,058 of merchandise to ¥1,238.','Build this cart in the demo','One salmon and two tasting trios in the cart'],
 insights:['Separating orders from visits','This screenshot uses 1,200 simulated visits to demonstrate the funnel. In the demo, choose the store’s own activity to check how cancelling an order changes merchandise value.','Open store insights','Analytics dashboard with 1,200 simulated visits']
};
const replay=ja?[
 [4,5,'通信が切れたまま4袋と記録','サーモンはC-02に4袋、C-01に1袋あります。端末にはC-02の実数4袋と、その時点の在庫データの版番号（2）を保存します。店舗ではまだ5組を販売できます。'],
 [3,3,'2つのロットから1袋ずつ出荷','C-01の最後の1袋と、C-02の1袋を出荷します。C-02の在庫は3袋になり、版番号は4に変わります。販売できるセットは残り3組です。'],
 [3,0,'再計数まで販売を一時停止','棚卸しの後に出荷があったため、店舗はC-02の在庫を3袋のまま保ち、新規注文への引き当てを止めます。C-01も空なので、販売できるセットは一時的に0組になります。'],
 [3,3,'3袋と確認し、販売を再開','数え直した結果は帳簿と同じ3袋でした。店舗がC-02の保留を解除すると、入荷がなくても再び3組を販売できるようになります。']
]:[
 [4,5,'The phone saves four offline.','Lot C-02 has four pouches and C-01 has one. The phone saves a count of four against revision 2 of C-02. The shop can still sell five trios.'],
 [3,3,'The shipment changes both lots.','The shop ships one pouch from C-01 and one from C-02. The first lot is empty. C-02 now has three pouches at revision 4.'],
 [3,0,'The store holds the lot for review.','The lot changed after the count. The store keeps three on hand and pauses new reservations. With no other salmon available, the trio is temporarily unavailable.'],
 [3,3,'Three trios are available again.','A fresh count confirms three pouches. The store lifts the hold and resumes sales without adding any physical stock.']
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
for(const b of document.querySelectorAll('button[data-step]'))b.onclick=()=>step(Number(b.dataset.step));
for(const b of document.querySelectorAll('button[data-view]'))b.onclick=()=>{view=b.dataset.view;render()};
for(const b of document.querySelectorAll('button[data-lang]'))b.onclick=()=>{lang=b.dataset.lang;render()};
byId('expand').onclick=()=>{const wide=byId('wide');wide.src=byId('screen').src;wide.alt=byId('screen').alt;byId('zoom').showModal()};
byId('zoom').onclick=e=>{if(e.target===byId('zoom'))byId('zoom').close()};
step(2);render();
