// =====================================================================
// 쿠보몰 번들 (관리자가 만드는 묶음 상품) 데이터 액세스
//
// 컬렉션: shop_bundles/{bundleId}
//
// 누구나 read (사이트 노출용), 관리자만 write (firestore.rules 가드).
// 번들은 이름·설명·가격·사진만 가진다. 구성품·재고는 쿠보몰이 다루지 않는다
// (현장에서 구성하고 ERP 에서 수동 차감). 품절은 관리자가 soldOut 으로 직접 표시.
// =====================================================================

import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from "firebase/firestore";

import { db } from "./firebase";
import type { ShopBundle } from "@/types";

const COLLECTION = "shop_bundles";

export async function listBundles(opts?: {
  publicOnly?: boolean;
}): Promise<ShopBundle[]> {
  if (!process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID) return [];
  const colRef = collection(db, COLLECTION);
  const q = opts?.publicOnly
    ? query(colRef, where("isPublic", "==", true))
    : colRef;
  const snap = await getDocs(q);
  const items = snap.docs.map((d) => d.data() as ShopBundle);
  items.sort((a, b) => a.name.localeCompare(b.name, "ko"));
  return items;
}

export async function getBundle(id: string): Promise<ShopBundle | null> {
  const snap = await getDoc(doc(db, COLLECTION, id));
  if (!snap.exists()) return null;
  return snap.data() as ShopBundle;
}

export interface BundleInput {
  name: string;
  description?: string;
  price: number;
  /** 대표 사진 URL. 빈 문자열이면 사진 없음. */
  imageUrl?: string;
  isPublic: boolean;
  soldOut: boolean;
}

/** 저장 전 검증 + 정리. 문제가 있으면 한국어 메시지로 throw. */
function normalizeBundleInput(input: BundleInput) {
  const name = input.name.trim();
  if (!name) throw new Error("번들명을 입력해주세요.");
  if (!Number.isInteger(input.price) || input.price <= 0)
    throw new Error("번들 가격은 1원 이상의 정수로 입력해주세요.");
  return {
    name,
    description: input.description?.trim() ?? "",
    price: input.price,
    imageUrl: input.imageUrl?.trim() ?? "",
    isPublic: input.isPublic,
    soldOut: input.soldOut,
  };
}

/** 번들 생성 — 새 문서 ID 를 돌려준다. */
export async function createBundle(
  input: BundleInput & { createdBy: string },
): Promise<string> {
  const data = normalizeBundleInput(input);
  const ref = doc(collection(db, COLLECTION));
  await setDoc(ref, {
    id: ref.id,
    ...data,
    createdBy: input.createdBy,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
  return ref.id;
}

export async function updateBundle(id: string, input: BundleInput) {
  const data = normalizeBundleInput(input);
  await updateDoc(doc(db, COLLECTION, id), {
    ...data,
    updatedAt: serverTimestamp(),
  });
}

export async function deleteBundle(id: string) {
  await deleteDoc(doc(db, COLLECTION, id));
}
