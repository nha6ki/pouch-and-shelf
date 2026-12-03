import {demoRequest,reset} from "./store";
"use client";
import { track,context,beforeOrder } from "./measure";
import { copy, textures } from "./editorial";
import { useEffect, useRef, useState } from "react";
import type { Action } from "../src/inventory";
import type { Lot, Assignment, Movement } from "../src/lot-types";
import { readDraft, writeDraft } from "./draft";
import { remaining, pouchDemand, quote, type Cart, samples, skus, specifications, trioPrice, trioGrams, trioSaving, type Receipt, type Sku } from "./catalog";
type Snapshot = {
  counts: {sku:Sku;lot:string;observed:number;prior:number;held:number;result:string}[];
  day: string; lots: Lot[]; movements: Movement[];
  cartScope: string;
  rows: { sku: Sku; on_hand: number; held: number; available: number }[];
  availableSets: number;
  orders: { id: string; status: string; quantities: Partial<Record<Sku, number>>; receipt: Receipt | null; blocked: boolean; canReplace: boolean; allocations: Assignment[] }[];
};
const errors: Record<string, [string, string]> = {
  expired: ["引当済みのロットが期限切れです。店舗管理の出荷管理で代替在庫を確認してください。", "A reserved lot has expired. Check replacement stock under Fulfillment in the store desk."],
  lotDateConflict: ["このロット番号は別の賞味期限で登録済みです。", "This lot code already has a different best-before date."],
  lotInput: ["ロット番号と有効な日付を入力してください。", "Enter a lot code and a valid date."],
  shortage: [
    "選択した商品は在庫不足です。",
    "There are too few pouches to fill this order.",
  ],
  network: [
    "結果を取得できません。同じ操作を再試行してください。",
    "Could not confirm the result. Retry the same action.",
  ],
  session: [
    "ページを再読み込みしてください。",
    "Reload the page to start a new session.",
  ],
};
function Pack({sku}:{sku:Sku}) {
  return <span aria-hidden="true" className={"pack pack-"+sku}/>;
}
export default function Page() {
  const [cart, setCart] = useState<Cart>({});
  const [view,setView]=useState("shop");
  const [filter,setFilter]=useState("all");
  const review=useRef<HTMLDialogElement>(null);
  const [added,setAdded]=useState<Sku|"set"|null>(null);
  useEffect(()=>{
    function navigate(){
      const hash=location.hash.slice(1);
      setView(["cart","orders","store"].includes(hash)?hash:"shop");
      setAdded(null);
      review.current?.close();
      detail.current?.close();
      window.scrollTo(0,0);
    }
    navigate();
    window.addEventListener("hashchange",navigate);
    return ()=>window.removeEventListener("hashchange",navigate);
  },[]);
  useEffect(()=>{
    if(!added) return;
    const id=setTimeout(()=>setAdded(null),3500);
    return ()=>clearTimeout(id);
  },[added,cart]);
  const detail=useRef<HTMLDialogElement>(null);
  const [focusSku,selectSku]=useState<Sku>("A");
  const [en, setEn] = useState(()=>document.documentElement.lang==="en");
  const [data, setData] = useState<Snapshot | null>(null);
  const [lotIndex,chooseLot]=useState("C:C-02"); const [observed,setObserved]=useState("2"); const startOver=useRef<HTMLDialogElement>(null);
  const countLot=data?.lots.find(l=>l.sku+":"+l.lot===lotIndex);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [sku, setSku] = useState<Sku>("C");
  const [n, setN] = useState(2);
  const [lotChoice, setLotChoice] = useState("C-02");
  const [newCode, setNewCode] = useState("");
  const [newExpiry, setNewExpiry] = useState("");
  const [confirmed, setConfirmed] = useState("");
  const sending = useRef(false);
  const pending = useRef<{ key: string; action: Action } | null>(null);
  const initialFetch = useRef<Promise<{ok:boolean; value:Snapshot & {error?:string}}> | null>(null);
  const text = (ja: string, eng: string) => (en ? eng : ja);
  useEffect(() => {
    document.documentElement.lang = en ? "en" : "ja";
  },[en]);
  const names:Record<string,[string,string]>={
      shop:["猫用ウェットフード6種","Wet cat food in Japan"],
      cart:["カート","Cart"], orders:["注文履歴","Orders"], store:["店舗管理","Store desk"]
    };

  useEffect(() => {
    let alive = true;
    const params=new URLSearchParams(location.search);
    const lang=params.get("lang");
    if(lang==="en" || lang==="ja"){
      setEn(lang==="en");
      try{sessionStorage.setItem("ps-language",lang)}catch{}
    }else{
      try{setEn(document.documentElement.lang==="en")}catch{}
    }
    const texture=params.get("texture");
    if(textures.some(t=>t.id===texture) && texture){
      setFilter(texture);
      requestAnimationFrame(()=>document.querySelector(".range")?.scrollIntoView());
    }
    initialFetch.current ??= demoRequest("/api/demo").then(async response => ({
      ok: response.ok, value: await response.json()
    }));
    initialFetch.current.then(({ok,value}) => {
      if (!alive) return;
      if (ok) {
        const draft = readDraft(value.cartScope);
        const completed = draft.orderKey && value.orders.some(order => order.id === draft.orderKey);
        if (completed) {
          writeDraft(value.cartScope, { cart: {} });
          setConfirmed(draft.orderKey!);
        } else {
          setCart(draft.cart);
          if (draft.orderKey) {
            pending.current = { key: draft.orderKey, action: { kind: "order", cart: draft.cart } };
            setError("network");
          }
        }
        setData(value);
      }
      else setError(value.error || "server");
    })
      .catch(() => {
        if (alive) setError("network");
      });
    return () => {
      alive = false;
    };
  }, []);
  async function act(action: Action) {
    if (sending.current || !data) return;
    sending.current = true;
    const request = pending.current ?? { key: crypto.randomUUID(), action };
    pending.current = request;
    if (request.action.kind === "order") {
      writeDraft(data.cartScope, { cart: request.action.cart, orderKey: request.key });
    }
    setBusy(true);
    setError("");
    try {
      if(request.action.kind==="order") await beforeOrder();
      const r = await demoRequest("/api/demo", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({...request,attribution:request.action.kind==="order"?context():undefined}),
      });
      const result = await r.json();
      if (r.ok) {
        if (request.action.kind === "order") {
          writeDraft(data.cartScope, { cart: {} });
          setCart({});
          setConfirmed(request.key);
          window.scrollTo(0,0);
        }
        setData(result);
        pending.current = null;
      } else if (r.status < 500) {
        setError(result.error);
        pending.current = null;
        if (request.action.kind === "order") writeDraft(data.cartScope, { cart: request.action.cart });
        if (result.error === "shortage" || result.error === "expired" || result.error === "closed") {
          const fresh = await demoRequest("/api/demo", { cache: "no-store" });
          if (fresh.ok) setData(await fresh.json());
        }
      } else setError("network");
    } catch {
      setError("network");
    } finally {
      sending.current = false;
      setBusy(false);
    }
  }
  useEffect(()=>{
    if(data && view==="shop" && !["#store","#orders","#cart"].includes(location.hash)) track("visit");
  },[data?.cartScope,view]);
  const skuLots = data?.lots.filter(lot => lot.sku === sku) ?? [];
  const selectedLot = lotChoice || skuLots.find(lot => !lot.expired)?.lot || "new:";
  const existing = skuLots.find(lot => lot.lot === selectedLot);
  const lotCode = existing?.lot ?? newCode.trim();
  const expiry = existing?.expiry ?? newExpiry;
  const movementNames: Record<string,[string,string]> = {
    reserve: ["注文引当","Reserve"], ship: ["出荷","Ship"], cancel: ["取消","Cancel"], receive: ["入荷","Receive"],
    count: ["棚卸し反映","Count applied"], review: ["棚卸し要確認","Count under review"],
    release: ["期限切れ引当の解除","Release expired hold"], reallocate: ["再引当","Reallocate"],
  };
  const preview = quote(cart);
  const shortages = data?.rows.filter(row => pouchDemand(cart, row.sku) > row.available) ?? [];
  const itemName = (key: Sku | "set") => key === "set" ? text("3種セット", "Tasting trio") : samples[key][Number(en)];
  const capacity=(key:Sku|"set")=>remaining(cart,key,data?.rows??[]);
  function addLabel(key:Sku|"set"){
    if(data && !capacity(key)){
      const stock=key==="set"?data.availableSets:data.rows.find(row=>row.sku===key)?.available;
      return stock?text("追加上限に達しました","Cart limit reached"):text("在庫切れ","Out of stock");
    }
    return key==="set"?text("セットをカートに追加","Add trio to cart"):text("カートに追加","Add to cart");
  }
  function changeQuantity(key: Sku | "set", quantity: number) {
    if (!data || sending.current || pending.current || quantity < 0 || quantity > 100) return;
    if(quantity-(cart[key]??0)>capacity(key))return;
    if(quantity>(cart[key]??0))track("add",key);
    const next = { ...cart };
    if (quantity) next[key] = quantity;
    else delete next[key];
    writeDraft(data.cartScope, { cart: next });
    if(view==="shop") setAdded(key);
    setCart(next);
    setConfirmed("");
    setError("");
  }
  function switchLanguage() {
    const next = !en;
    setEn(next);
    const url=new URL(location.href);
    url.searchParams.set("lang",next?"en":"ja");
    history.replaceState(history.state,"",url);
    try { sessionStorage.setItem("ps-language", next ? "en" : "ja"); } catch {}
  }
  const yen = (amount: number) => en ? "¥" + amount.toLocaleString("en-US") : amount.toLocaleString("ja-JP") + "円";
  const locked = busy || !data || Boolean(pending.current);
  const count=preview.lines.reduce((n,l)=>n+l.quantity,0);
  const store=view==="store";
  const guide=en?"./guide-en.html":"./guide-ja.html";
  const choices=[["all",text("すべて","All")],...textures.map(t=>[t.id,t.names[Number(en)]])];
  const visible=textures.find(t=>t.id===filter)?.keys??skus;
  function chooseTexture(id:string){
    setFilter(id);
    const url=new URL(location.href);
    if(id==="all")url.searchParams.delete("texture");else url.searchParams.set("texture",id);
    history.replaceState(history.state,"",url);
  }
  const openOrders=data?.orders.filter(o=>o.status==="open").length;
  return (
    <main data-view={view}>
      <title>{names[view][Number(en)]+" | Pouch & Shelf"}</title>
      <meta name="description" content={text("架空の猫用ウェットフード6種と食べ比べセットを比較できる日英デモストアです。決済・配送はありません。","Compare six wet cat food pouches and a tasting trio in this bilingual demo store for Japan. No payments or deliveries.")}/>
      <header>
        <a href="#shop" className="brand"><img src="./logo.svg" alt="Pouch &amp; Shelf" /></a>
        <nav aria-label={text("メニュー","Menu")}>
          {[["shop",text("商品一覧","Shop")],["orders",text("注文履歴","Orders")],["store",text("店舗管理","Store desk")]].map(([id,label])=>
            <a key={id} data-testid={"nav-"+id} href={"#"+id} aria-current={view===id?"page":undefined}>{label}</a>)}
          <a href={guide} data-testid="guide">{text("選び方","Guide")}</a>
        </nav>
        <div className="header-actions">
          <button className="lang" onClick={switchLanguage}>{text("English","日本語")}</button>
          <a href="#cart" data-testid="nav-cart" aria-current={view==="cart"?"page":undefined}>
            <svg width="18" height="20" viewBox="0 0 20 22" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true"><path d="M3 7h14l1 13H2zM6 9V5a4 4 0 0 1 8 0v4"/></svg>
            {text("カート","Cart")} <b>{count}</b>
          </a>
        </div>
      </header>
      <div className="demoline"><span>{text("体験版　このタブのみで保存・決済なし","Demo · Saved in this tab only · No payment")}</span><button className="reset-demo" onClick={()=>startOver.current?.showModal()}>{text("最初から試す","Reset demo")}</button></div>
      <dialog ref={startOver} className="review" aria-labelledby="reset-heading">
       <h2 id="reset-heading">{text("最初から試しますか？","Start over?")}</h2>
       <p>{text("このタブのカート、注文、棚卸し記録、分析データを消去して、初期在庫に戻します。","Clear this tab’s cart, test orders, inventory changes and activity, and restore the starting stock.")}</p>
       <button onClick={reset}>{text("初期状態に戻す","Restore starting stock")}</button>
       <button className="lang" onClick={()=>startOver.current?.close()}>{text("戻る","Keep my demo")}</button>
      </dialog>
      {error && (
        <p role="alert">
          {!data ? text("店舗データを取得できませんでした。店舗の起動を確認して再読み込みしてください。","Could not load the store. Check that it is running and reload.") : errors[error]?.[Number(en)] ??
            text(
              "操作できません。再読み込みで現在の状態を確認してください。",
              "Refresh to check the current state.",
            )}{" "}
          {!data && <button onClick={()=>location.reload()}>{text("再読み込み","Reload")}</button>}
          {pending.current && (
            <button
              disabled={busy}
              onClick={() => act(pending.current!.action)}
            >
              {text("再試行", "Retry")}
            </button>
          )}
        </p>
      )}
      <div hidden={view!=="shop"}>
      <section className="intro">
        <div className="trio-copy">
          <span className="kicker">{text("猫用ウェットフード　/　デモストア","Wet cat food　/　Demo store")}</span>
          <h1>{text("3種の食べ比べセット", "The tasting trio")}</h1>
          <p>
            {text(
              "チキン、ツナ、サーモンを各1袋。グレービー、ゼリー、なめらかローフの3つの食感をお試しください。",
              "Compare three textures with one pouch each of chicken in gravy, tuna in jelly and smooth salmon loaf.",
            )}
          </p>
          <p><strong>{yen(trioPrice)}</strong> · {trioGrams}g · {text("単品合計より", "Save ")}{yen(trioSaving)}{text("お得", " vs singles")}</p>
          <button data-testid="add-set" disabled={locked || !capacity("set")}
            onClick={() => changeQuantity("set", (cart.set ?? 0) + 1)}>{addLabel("set")}</button>
        <aside aria-live="polite">
          <b data-testid="sets">{data?.availableSets ?? "…"}</b>
          {text("セット販売可能", data?.availableSets === 1 ? "set available" : "sets available")}
          {data && count>0 && <div>{text("カートを考慮した追加可能数 ","More trios you can add: ")}{capacity("set")}</div>}
        </aside>
        </div>
        <img className="trio-photo" src="./trio.webp" width="1254" height="1254" fetchPriority="high" alt={text("チキン、ツナ、サーモンの3袋","Chicken, tuna and salmon pouches")}/>
      </section>
      <section className="range">
        <div className="range-title"><h2>{text("単品を比べる","Compare the pouches")}</h2>
          <div className="filters" role="group" aria-label={text("食感で絞り込み","Filter by texture")}>
            {choices.map(([id,label])=><button key={id} aria-pressed={filter===id} onClick={()=>chooseTexture(id)}>{label}</button>)}
          </div>
        </div>
        <div className="pouches">
          {visible.map(key => {
            const item = specifications[key];
            const available = data?.rows.find(row => row.sku === key)?.available;
            return <div className="pouch" key={key}>
              <button className="inspect" aria-haspopup="dialog" aria-label={itemName(key)+text("の詳細を見る"," · View details")} onClick={()=>{track("view",key);selectSku(key);detail.current?.showModal()}}>
                <Pack sku={key}/>
              </button>
              <h3><button className="name-link" onClick={()=>{track("view",key);selectSku(key);detail.current?.showModal()}}>{samples[key][Number(en)]}</button></h3>
              <p>{item.texture[Number(en)]} · {item.grams}g</p>
              <div className="unit"><b>{yen(item.price)}</b> <small>{yen(Number((item.price * 100 / item.grams).toFixed(2)))} / 100g</small></div>
              <small className="stock-label">{text("販売可能 ", "Available ")}{available ?? "…"}{text("袋", " pouches")}</small>
              <button data-testid={"add-" + key}
                aria-label={itemName(key) + (capacity(key)?text("をカートに追加", " · Add to cart"):" · "+addLabel(key))}
                disabled={locked || !capacity(key)}
                onClick={() => changeQuantity(key, (cart[key] ?? 0) + 1)}>{addLabel(key)}</button>
            </div>;
          })}
        </div>
      </section>
      <section className="story">
        <img src="./shelf.webp" width="1536" height="1024" loading="lazy" alt={text("木の棚の上で、3色のパウチを見つめる黒猫","A black cat studying the three pouches on a wooden shelf")}/>
        <div><h2>{text("好きな食感は、どれ？","Which texture would your cat pick?")}</h2>
        <p>{text("同じ魚のパウチでも、ツナはほぐしたフレーク、サーモンはなめらかなローフ。黒猫のいる棚から、食感を手がかりに選んでみましょう。","Tuna comes in flakes, salmon in a smooth loaf. Follow the black cat to the shelf and compare six pouches by texture.")}</p>
        <a href={guide}>{text("食感で選ぶガイド","Explore the texture guide")}</a></div>
      </section>
      {added && <div className="toast" role="status">{itemName(added)}{text("を追加しました"," added")}<a href="#cart">{text("カートを見る","View cart")}</a></div>}
      </div>
      <dialog ref={detail} aria-labelledby="flavor-title" className="flavor">
        <form method="dialog"><button aria-label={text("閉じる","Close")}>×</button></form>
        <Pack sku={focusSku}/>
        <div><small>PS-{focusSku}</small>
        <h2 id="flavor-title">{itemName(focusSku)}</h2>
        <p>{specifications[focusSku].texture[Number(en)]} · {specifications[focusSku].grams} g</p>
        <div className="flavor-copy">{copy[focusSku][Number(en)]}</div>
        <strong>{yen(specifications[focusSku].price)}</strong>
        <button className="detail-add" disabled={locked || !capacity(focusSku)}
          onClick={()=>{changeQuantity(focusSku,(cart[focusSku]??0)+1); detail.current?.close()}}>{addLabel(focusSku)}</button></div>
      </dialog>
      <section hidden={view!=="cart"} className="cart-panel">
        <h1>{text("カート","Your cart")}</h1>
        {confirmed && <p role="status">{text("注文を受け付けました", "Order confirmed")} · #{confirmed.slice(0, 8)}　<a href="#orders">{text("注文履歴を見る","View orders")}</a></p>}
        {!preview.lines.length ? <div className="empty"><p>{text("カートは空です。", "Your cart is empty.")}</p><a href="#shop">{text("商品一覧へ","Browse the shop")}</a></div> : <div className="checkout-grid">
          <ul className="cart-lines">
            {preview.lines.map(line => <li key={line.key} data-testid={"line-" + line.key}>
              <div className="cart-item">{line.key==="set"?<img src="./trio.webp" alt=""/>:<Pack sku={line.key}/>}<span><b>{itemName(line.key)}</b><br/><small>{yen(line.unitPrice)} × {line.quantity}</small></span></div>
              <div className="quantity">
                <button className="lang" disabled={locked || line.quantity === 1} aria-label={itemName(line.key) + text("を1点減らす", " · Decrease")} onClick={() => changeQuantity(line.key, line.quantity - 1)}>−</button>
                <span>{line.quantity}</span>
                <button className="lang" disabled={locked || !capacity(line.key)} aria-label={itemName(line.key) + text("を1点増やす", " · Increase")} onClick={() => changeQuantity(line.key, line.quantity + 1)}>＋</button>
              </div>
              <div><b>{yen(line.unitPrice * line.quantity)}</b><br/>
                <button className="remove" disabled={locked} aria-label={itemName(line.key) + text("を削除", " · Remove")} onClick={() => changeQuantity(line.key, 0)}>{text("削除", "Remove")}</button></div>
            </li>)}
          </ul>
          <div className="summary"><h2>{text("お支払い明細","Summary")}</h2>
          {shortages.map(row => <p role="alert" key={row.sku}>{itemName(row.sku)} · {text("必要 ", "Requested ")}{pouchDemand(cart,row.sku)}{text("袋 ／ 販売可能 ", " pouches / available ")}{row.available}{text("袋。数量を減らしてください。", ". Reduce the quantity to continue.")}</p>)}
          <p className="pricebreak" aria-live="polite">
            {text("商品（税込）", "Items (tax incl.) ")}{yen(preview.subtotal)} · {text("デモ送料 ", "Demo shipping ")}{yen(preview.shipping)}<br />
            <strong>{text("注文合計 ", "Order total ")}{yen(preview.total)}</strong>
          </p>
          <button data-testid="review" disabled={locked || !!shortages.length} onClick={()=>{track("review");review.current?.showModal()}}>{text("注文内容を確認","Review order")}</button>
          <p className="note">{text("テスト注文です。決済・配送は行いません。","Test orders only. No payment or delivery.")}</p>
          <a className="faq-link" href={guide+"#faq"}>{text("送料・キャンセルについて","Shipping and cancellations")}</a>
          <a href="#shop">{text("買い物を続ける","Continue shopping")}</a></div>
          <dialog ref={review} className="review" aria-labelledby="review-title">
            <h2 id="review-title">{text("注文内容の確認","Review your order")}</h2>
            {preview.lines.map(l=><p key={l.key}>{itemName(l.key)} × {l.quantity}<b>{yen(l.quantity*l.unitPrice)}</b></p>)}
            <p>{text("送料","Shipping")}<b>{yen(preview.shipping)}</b></p>
            <p className="total">{text("合計（税込）","Total incl. tax")}<b>{yen(preview.total)}</b></p>
            <small>{text("デモのため、実際の請求や配送はありません。","This demo will not charge you or ship products.")}</small>
            <button data-testid="checkout" disabled={locked || !!shortages.length} onClick={()=>{review.current?.close();act({kind:"order",cart})}}>{text("テスト注文を確定","Place test order")}</button>
            <button className="lang" onClick={()=>review.current?.close()}>{text("カートに戻る","Edit cart")}</button>
          </dialog>
        </div>}
      </section>
      <div hidden={!store} className="desk">
        <h1>{text("店舗管理","Store desk")}</h1>
        <p className="note">{text("デモ店舗です。入荷や出荷は、このブラウザのテスト注文と在庫に反映されます。","This demo shares stock and test orders with the shop in this browser.")}</p>
        <p className="insight-link"><a href={"./insights.html?lang="+(en?"en":"ja")}>{text("アクセス解析・注文分析","Traffic and orders")}</a></p>
        <div className="metrics">{[
          [text("出荷待ち","Open orders"),openOrders],
          [text("販売可能な袋数","Available pouches"),data?.rows.reduce((n,r)=>n+r.available,0)],
          [text("販売可能セット","Available trios"),data?.availableSets],
          [text("要再計数ロット","Lots to recount"),data?.lots.filter(l=>l.review).length]
        ].map(([label,value])=><div key={label}><small>{label}</small><b>{value??"…"}</b></div>)}</div>
        <div className="desk-grid">
      <section className="stock">
        <h2>{text("棚の在庫", "On the shelf")}</h2>
        <table>
          <thead>
            <tr>
              {[
                text("商品", "Product"),
                text("実棚", "On hand"),
                text("引当済", "Reserved"),
                text("販売可能", "Available"),
              ].map((v) => (
                <th key={v}>{v}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {data?.rows.map((row) => (
              <tr key={row.sku}>
                <th>
                  <small>{row.sku}</small> {samples[row.sku][Number(en)]}
                </th>
                <td>{row.on_hand}</td>
                <td>{row.held}</td>
                <td>{row.available}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <p className="note">{text("判定日（日本時間）","Inventory date (Japan time) ")}{data?.day} · {text("賞味期限当日は販売・出荷できます。","Pouches can be sold and shipped through their best-before date.")}</p>
        <details className="lot-details counting"><summary>{text("オフライン棚卸しを試す","Try an offline count")}</summary>
          <p>{text("このタブでAndroidの保存と同期を再現します。C-02を2袋で保存し、同じロットに入荷してから同期すると、再計数が必要になります。","Simulate the Android workflow in this tab. Save a count of 2 for C-02, receive more into C-02, then sync. The store will ask you to recount.")}</p>
          {data?.pending?<><p role="status">{data.pending.lot} · {data.pending.observed} · {text("未送信","Pending")}</p>
          <button disabled={locked} onClick={()=>act({kind:"syncCount"})}>{text("今すぐ同期","Sync count")}</button></>:<>
          <label>{text("棚卸しロット","Count lot")}<select value={lotIndex} onChange={e=>{chooseLot(e.target.value);setObserved("")}}>{data?.lots.map(l=><option key={l.sku+l.lot} value={l.sku+":"+l.lot}>{l.sku} / {l.lot} · {text("実棚 ","On hand ")}{l.on_hand}</option>)}</select></label>
          <label>{text("数えた袋数（引当分を含む）","Count including reserved pouches")}<input type="number" min="0" max="9999" value={observed} onChange={e=>setObserved(e.target.value)}/></label>
          <button disabled={locked||!countLot||!/^\d{1,4}$/.test(observed)} onClick={()=>act({kind:"saveCount",sku:countLot.sku,lot:countLot.lot,observed:Number(observed)})}>{text("端末に仮保存","Save offline count")}</button></>}
          <div aria-live="polite">{data?.counts.slice(0,3).map((c,i)=><p key={i}><b>{c.lot} · {c.observed} · {c.result==="applied"?text("反映済","Applied"):text("要再計数","Recount needed")}</b><br/>{text("同期時の実棚 ","On hand at sync ")}{c.prior} · {text("引当 ","Reserved ")}{c.held}</p>)}</div>
        </details>
        <details className="lot-details"><summary>{text("ロット別の在庫", "Stock by lot")}</summary>
          {data?.lots.some(l => l.lot === "LEGACY") && <p>{text("LEGACY は旧版在庫の移行用ロットです。賞味期限は移行日から30日後のデモ用仮日付です。","LEGACY identifies migrated demo stock with an assigned date 30 days after migration.")}</p>}
          <div className="lot-list">{data?.lots.map(l => <div key={l.sku+l.lot} className="lot-row">
            <b>{itemName(l.sku)} · {l.lot}</b> <span>{l.expiry} · {l.review && text("要再計数・新規引当停止 ／ ","Under review · holds paused / ")}{l.expired ? text("期限切れ","Expired") : text("期限内","In date")}</span>
            <small>{text("実棚 ","On hand ")}{l.on_hand} ／ {text("引当 ","Held ")}{l.held} ／ {text("販売可能 ","Available ")}{l.available}</small>
          </div>)}</div>
        </details>
        <details className="lot-details"><summary>{text("直近の在庫履歴（最大50件）","Recent stock movements (up to 50)")}</summary>
          {!data?.movements.length && <p>{text("まだ操作はありません。","No movements yet.")}</p>}
          {data?.movements.map((m,index) => <div className="lot-row" key={index}>
            <b>{movementNames[m.kind]?.[Number(en)]} · {itemName(m.sku)} · {m.lot}</b>
            <span>{new Date(m.recorded_at).toLocaleString(en ? "en-GB" : "ja-JP",{timeZone:"Asia/Tokyo"})} JST {m.order_id && " · #"+m.order_id.slice(0,8)}</span>
            <small>{text("実棚増減 ","On-hand change ")}{m.delta_on_hand} ／ {text("引当増減 ","Hold change ")}{m.delta_held}</small>
          </div>)}
        </details>
      </section>
      <section className="grid">
        <article>
          <h2>{text("店舗の入荷", "Receive stock")}</h2>
          <div className="fields">
            <label>
              {text("商品", "Product")}
              <select
                value={sku}
                onChange={(e) => {setSku(e.target.value as Sku); setLotChoice(""); setNewCode(""); setNewExpiry("");}}
              >
                {Object.entries(samples).map(([k, v]) => (
                  <option key={k} value={k}>
                    {v[Number(en)]}
                  </option>
                ))}
              </select>
            </label>
            <label>
              {text("袋数", "Pouches")}
              <input
                type="number"
                min="1"
                max="100"
                value={n || ""}
                onChange={(e) => setN(Number(e.target.value))}
              />
            </label>
          </div>
          <label>{text("入荷ロット", "Receiving lot")}
            <select aria-label={text("入荷ロット", "Receiving lot")} value={selectedLot} onChange={e => setLotChoice(e.target.value)}>
              {skuLots.map(l => <option key={l.lot} value={l.lot}>{l.lot} · {l.expiry}{l.expired ? text("（期限切れ）"," (expired)") : ""}</option>)}
              <option value="new:">{text("新しいロット", "New lot")}</option>
            </select>
          </label>
          {selectedLot === "new:" && <>
            <label>{text("ロット番号（英数字・.・_・-）", "Lot code (letters, digits, . _ -)")}<input value={newCode} maxLength={48} onChange={e => setNewCode(e.target.value)}/></label>
            <label>{text("賞味期限", "Best before")}<input type="date" value={newExpiry} onChange={e => setNewExpiry(e.target.value)}/></label>
          </>}
          {data && expiry && expiry < data.day && <p>{text("期限切れの入荷分は実棚のみに加算します。","Expired receipts increase the physical count only.")}</p>}
          <button
            disabled={locked || !/^[A-Za-z0-9][A-Za-z0-9._-]{0,47}$/.test(lotCode) || !expiry || !Number.isInteger(n) || n < 1 || n > 100}
            onClick={() => act({ kind: "receive", sku, quantity: n, lot: lotCode, expiry })}
          >
            {text("入荷を記録", "Receive pouches")}
          </button>
        </article>
      </section>
        </div>
      </div>
      <section className="history" hidden={view!=="orders" && !store}>
        {store?<h2>{text("出荷管理","Fulfillment")}</h2>:<h1>{text("注文履歴","Order history")}</h1>}
        {!data?.orders.length ? (
          <p>{text("まだ注文はありません。", "No orders yet.")}</p>
        ) : (
          data.orders.map((o) => (
            <div className="order" key={o.id}>
              <span>
                <strong>#{o.id.slice(0, 8)}</strong>
                <br />
                {o.receipt ? <>
                  {o.receipt.lines.map(line => (line.key === "set" ? text("3種セット", "Tasting trio") : samples[line.key][Number(en)]) + " × " + line.quantity).join(" / ")}
                  <br />{text("商品 ", "Items ")}{yen(o.receipt.subtotal)} · {text("送料 ", "Shipping ")}{yen(o.receipt.shipping)}
                  <br /><b>{text("注文時合計 ", "Total at order ")}{yen(o.receipt.total)}</b>
                </> : <>
                  {Object.entries(o.quantities).filter(([, qty]) => qty > 0).map(([k,v]) => samples[k as Sku][Number(en)] + " × " + v).join(" / ")}
                  <br /><small>{text("価格設定前の注文", "Order predates pricing")}</small>
                </>}
                {store && !!o.allocations.length && <small className="assignment">{text("割当ロット ", "Assigned lots ")}{o.allocations.map(l => l.sku+" / "+l.lot+" × "+l.qty).join(" · ")}</small>}
                {store && o.blocked && <strong className="assignment">{o.canReplace ? text("期限切れ・代替ロットあり","Expired hold · replacement available") : text("期限切れ・代替不足。入荷または取消が必要です。","Expired hold · insufficient replacement. Receive stock or cancel.")}</strong>}
              </span>
              {o.status === "open" ? (
                <span>
                  <b className="status">{text("出荷待ち","Awaiting shipment")}</b>
                  {store && o.blocked && <button disabled={locked || !o.canReplace} onClick={() => act({kind:"reallocate",order:o.id})}>{text("期限内ロットへ再引当","Reallocate to valid lots")}</button>}
                  {store && <button
                    disabled={locked || o.blocked}
                    onClick={() => act({ kind: "ship", order: o.id })}
                  >
                    {text("出荷する", "Ship order")}
                  </button>}{" "}
                  <button
                    className="lang"
                    disabled={locked}
                    onClick={() => act({ kind: "cancel", order: o.id })}
                  >
                    {text("取消", "Cancel")}
                  </button>
                </span>
              ) : (
                <span className="status done">
                  {o.status === "shipped"
                    ? text("出荷済", "Shipped")
                    : text("取消済", "Cancelled")}
                </span>
              )}
            </div>
          ))
        )}
      </section>
      <footer>
        <span>{text("閲覧・注文の集計はこのタブ内で行います。","Views and orders are tallied in this tab.")}</span>
        <span>{text("デモストア · 架空の商品を使用しています。","Demo store · Fictional products.")}</span>
        <a href={en?"./project.html":"./project-ja.html"}>{text("制作事例","Project case study")}</a>
        <a href={guide+"#faq"}>{text("よくある質問","FAQ")}</a>
        <a href={en ? "./market-research-en.html" : "./market-research.html"}>{text("36商品の市場調査を見る", "Market research on 36 products")}</a>
        <p><a href={en?"./launch-brief.html#en":"./launch-brief.html#ja"}>{text("品ぞろえと価格の決定根拠（日英）", "Read the launch and pricing brief")}</a></p>
      </footer>
    </main>
  );
}
