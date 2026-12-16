// =====================================================================
// 장바구니 — localStorage 기반 (게스트도 사용 가능)
// 로그인 시 Firestore `shop_carts/{uid}` 와 동기화는 추후 단계.
// =====================================================================

import type { ShopCartItem } from "@/types";

const STORAGE_KEY = "cubo_shop_cart_v1";

export function getCartItems(): ShopCartItem[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (it): it is ShopCartItem =>
        typeof it === "object" &&
        it !== null &&
        typeof (it as ShopCartItem).productId === "string" &&
        typeof (it as ShopCartItem).quantity === "number",
    );
  } catch {
    return [];
  }
}

export function saveCartItems(items: ShopCartItem[]) {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
  window.dispatchEvent(new CustomEvent("cubo-cart-changed"));
}

// 장바구니 줄 식별 = (productId, kind). kind 를 생략하면 일반 상품,
// "bundle" 이면 쿠보몰 번들(shop_bundles ID).
type CartKind = ShopCartItem["kind"];

function isSameLine(it: ShopCartItem, productId: string, kind: CartKind) {
  return it.productId === productId && it.kind === kind;
}

export function addToCart(productId: string, quantity = 1, kind?: CartKind) {
  const items = getCartItems();
  const idx = items.findIndex((it) => isSameLine(it, productId, kind));
  if (idx >= 0) {
    items[idx].quantity += quantity;
  } else {
    items.push(kind ? { productId, quantity, kind } : { productId, quantity });
  }
  saveCartItems(items);
}

export function updateCartQuantity(
  productId: string,
  quantity: number,
  kind?: CartKind,
) {
  const items = getCartItems();
  const idx = items.findIndex((it) => isSameLine(it, productId, kind));
  if (idx < 0) return;
  if (quantity <= 0) {
    items.splice(idx, 1);
  } else {
    items[idx].quantity = quantity;
  }
  saveCartItems(items);
}

export function removeFromCart(productId: string, kind?: CartKind) {
  const items = getCartItems().filter(
    (it) => !isSameLine(it, productId, kind),
  );
  saveCartItems(items);
}

export function clearCart() {
  saveCartItems([]);
}
