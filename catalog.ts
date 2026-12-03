export const skus = ["A", "B", "C", "D", "E", "F"] as const;
export type Sku = (typeof skus)[number];
export const trio: readonly Sku[] = ["A", "B", "C"];
export const samples: Record<Sku, [string, string]> = {
  A: ["チキン", "Chicken"],
  B: ["ツナ", "Tuna"],
  C: ["サーモン", "Salmon"],
  D: ["かつお", "Bonito"],
  E: ["チキン＆ツナ", "Chicken & tuna"],
  F: ["まぐろ＆しらす", "Tuna & whitebait"],
};

export const specifications: Record<Sku, { grams: number; price: number; texture: [string, string] }> = {
  A: { grams: 55, price: 158, texture: ["グレービー仕立て", "Chunks in gravy"] },
  B: { grams: 55, price: 158, texture: ["ゼリー仕立て", "Flakes in jelly"] },
  C: { grams: 55, price: 158, texture: ["なめらかローフ", "Smooth loaf"] },
  D: { grams: 40, price: 128, texture: ["だしゼリー仕立て", "Flakes in broth jelly"] },
  E: { grams: 35, price: 138, texture: ["ざく切りグレービー", "Chunks in gravy"] },
  F: { grams: 55, price: 198, texture: ["フレーク入りゼリー", "Flakes in jelly"] },
};
export const trioPrice = 450;
export const trioGrams = trio.reduce((sum, sku) => sum + specifications[sku].grams, 0);
export const trioSaving = trio.reduce((sum, sku) => sum + specifications[sku].price, 0) - trioPrice;
export const shipping = 180;
export type Cart = Partial<Record<Sku | "set", number>>;
export function pouchDemand(cart: Cart, sku: Sku) {
  return (cart[sku] ?? 0) + (trio.includes(sku) ? cart.set ?? 0 : 0);
}
export function quote(cart: Cart) {
  const lines = [...skus, "set" as const].filter(key => cart[key]).map(key => ({
    key,
    quantity: cart[key]!,
    unitPrice: key === "set" ? trioPrice : specifications[key].price,
  }));
  const subtotal = lines.reduce((sum, line) => sum + line.quantity * line.unitPrice, 0);
  const delivery = lines.length ? shipping : 0;
  return { lines, subtotal, shipping: delivery, total: subtotal + delivery };
}
export type Receipt = ReturnType<typeof quote>;

// A trio and its singles consume the same stock. This is a UI limit only:
// availability is checked again by the database when the order is placed.
export function remaining(cart: Cart,key: Sku|"set",rows: readonly {sku:Sku;available:number}[]){
  const components = key==="set" ? trio : [key];
  return Math.max(0, Math.min(100-(cart[key]??0), ...components.map(sku=>
    (rows.find(row=>row.sku===sku)?.available??0)-pouchDemand(cart,sku)
  )));
}
