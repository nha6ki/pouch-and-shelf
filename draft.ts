import { skus, type Cart } from "./catalog";

export type Draft = { cart: Cart; orderKey?: string };

export function readDraft(scope: string): Draft {
  try {
    const value = JSON.parse(sessionStorage.getItem("ps-cart:" + scope) ?? "null");
    if (!value?.cart || typeof value.cart !== "object" || Array.isArray(value.cart)) return { cart: {} };
    const cart: Cart = {};
    for (const key of [...skus, "set" as const]) {
      const quantity = value.cart[key];
      if (Number.isInteger(quantity) && quantity > 0 && quantity <= 100) cart[key] = quantity;
    }
    const validKey = typeof value.orderKey === "string" &&
      /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(value.orderKey);
    return { cart, orderKey: validKey && Object.keys(cart).length ? value.orderKey : undefined };
  } catch {
    return { cart: {} };
  }
}

export function writeDraft(scope: string, draft: Draft) {
  try {
    const key = "ps-cart:" + scope;
    if (Object.keys(draft.cart).length) sessionStorage.setItem(key, JSON.stringify(draft));
    else sessionStorage.removeItem(key);
  } catch {
    // Private browsing can disable storage. The current page still holds the draft.
  }
}
