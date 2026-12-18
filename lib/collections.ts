// =====================================================================
// 컬렉션 (큐레이션 페이지) 데이터 액세스
//
// 컬렉션: shop_collections/{collectionId}
//
// 누구나 read (사이트 노출용), 관리자만 write (firestore.rules 가드).
//
// 소카테고리: parentId 로 부모 컬렉션을 가리킨다 (깊이 2단계까지만 허용).
// 부모·자식 모두 독립 컬렉션 문서이고 URL 은 그대로 /collections/{id}.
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
import type { ShopCollection } from "@/types";

const COLLECTION = "shop_collections";

/**
 * 홈 화면에 띄울 "추천 컬렉션" 의 고정 ID.
 *
 * 이 ID 의 컬렉션은 다음과 같이 특별 취급됩니다:
 *  - 홈 (`/`) 의 추천 그리드가 이 컬렉션의 productIds 를 그대로 사용.
 *  - "한 상품 = 한 컬렉션" 정책의 예외 — 다른 컬렉션에 이미 있는 상품도
 *    추천 컬렉션에는 추가 가능.
 */
export const FEATURED_COLLECTION_ID = "featured";

/**
 * 포켓몬카드 박스 컬렉션의 고정 ID.
 *
 * 홈 스포트라이트 섹션과 헤더 고정 메뉴("포켓몬카드")가 이 ID 를 사용합니다.
 * 컬렉션 자체는 일반 컬렉션과 동일하게 관리자 화면에서 생성·관리합니다.
 */
export const POKEMON_COLLECTION_ID = "pokemon-card";

export function isFeaturedCollection(c: { id: string }): boolean {
  return c.id === FEATURED_COLLECTION_ID;
}

/**
 * parentId 정규화 — undefined/null/빈 문자열 을 모두 "최상위"(null) 로 취급.
 * 필드가 없는 기존 문서도 그대로 최상위로 동작한다.
 */
export function normalizeParentId(
  c: Pick<ShopCollection, "parentId">,
): string | null {
  return c.parentId ? c.parentId : null;
}

/**
 * 소카테고리의 부모 후보 검증 — 부모 문서가 존재하고 최상위여야 한다.
 * 홈 추천(featured) 은 부모가 될 수 없고, 소카테고리(부모가 있는 컬렉션)도
 * 부모가 될 수 없다 (깊이 2단계 제한).
 */
async function assertAssignableParent(parentId: string): Promise<void> {
  if (parentId === FEATURED_COLLECTION_ID)
    throw new Error("홈 추천 컬렉션은 상위 카테고리가 될 수 없습니다.");
  const snap = await getDoc(doc(db, COLLECTION, parentId));
  if (!snap.exists())
    throw new Error(`상위 카테고리를 찾을 수 없습니다: ${parentId}`);
  const parent = snap.data() as ShopCollection;
  if (parent.parentId)
    throw new Error(
      "소카테고리는 상위 카테고리가 될 수 없습니다. (카테고리는 2단계까지만)",
    );
}

export async function listCollections(opts?: {
  publicOnly?: boolean;
}): Promise<ShopCollection[]> {
  if (!process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID) return [];
  const colRef = collection(db, COLLECTION);
  const q = opts?.publicOnly
    ? query(colRef, where("isPublic", "==", true))
    : colRef;
  const snap = await getDocs(q);
  const items = snap.docs.map((d) => d.data() as ShopCollection);
  items.sort((a, b) => (a.order ?? 999) - (b.order ?? 999));
  return items;
}

export async function getCollection(
  id: string,
): Promise<ShopCollection | null> {
  const snap = await getDoc(doc(db, COLLECTION, id));
  if (!snap.exists()) return null;
  return snap.data() as ShopCollection;
}

export interface CreateCollectionInput {
  id: string;
  name: string;
  description?: string;
  /** 상위 카테고리 ID (넣지 않으면 최상위 컬렉션) */
  parentId?: string | null;
  order?: number;
  isPublic?: boolean;
  createdBy: string;
}

export async function createCollection(input: CreateCollectionInput) {
  const id = input.id.trim();
  if (!id) throw new Error("컬렉션 ID 가 비어있습니다.");
  if (!/^[a-z0-9-]+$/.test(id))
    throw new Error("컬렉션 ID 는 영문 소문자/숫자/하이픈만 사용 가능합니다.");
  // undefined/빈 문자열 은 모두 최상위(null) 로 정규화
  const parentId = input.parentId ? input.parentId : null;

  const existing = await getDoc(doc(db, COLLECTION, id));
  if (existing.exists()) {
    throw new Error(`이미 존재하는 컬렉션 ID 입니다: ${id}`);
  }
  if (parentId) {
    if (id === FEATURED_COLLECTION_ID)
      throw new Error("홈 추천 컬렉션은 소카테고리가 될 수 없습니다.");
    await assertAssignableParent(parentId);
  }

  await setDoc(doc(db, COLLECTION, id), {
    id,
    name: input.name.trim(),
    description: input.description?.trim() ?? "",
    productIds: [],
    parentId,
    order: input.order ?? 999,
    isPublic: input.isPublic ?? true,
    createdBy: input.createdBy,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
}

export interface UpdateCollectionInput {
  id: string;
  name?: string;
  description?: string;
  productIds?: string[];
  /** 상위 카테고리 변경 (null 로 최상위 복귀). 넣지 않으면 그대로 둔다 */
  parentId?: string | null;
  order?: number;
  isPublic?: boolean;
}

export async function updateCollection(input: UpdateCollectionInput) {
  const { id, parentId, ...patch } = input;
  // parentId 를 명시적으로 넘긴 경우에만 검증·기록한다
  // (기존 호출처럼 넘기지 않으면 추가 읽기 없이 그대로 동작).
  // 최상위 복귀는 null 로 저장 — Firestore 에 undefined 를 쓰지 않도록.
  const nextParentId =
    parentId === undefined ? undefined : parentId ? parentId : null;

  if (nextParentId) {
    if (nextParentId === id)
      throw new Error("자기 자신을 상위 카테고리로 지정할 수 없습니다.");
    if (id === FEATURED_COLLECTION_ID)
      throw new Error("홈 추천 컬렉션은 소카테고리가 될 수 없습니다.");
    await assertAssignableParent(nextParentId);
    // 자식을 가진 컬렉션은 다른 컬렉션의 자식이 될 수 없다 (깊이 2단계 제한)
    const childrenSnap = await getDocs(
      query(collection(db, COLLECTION), where("parentId", "==", id)),
    );
    if (!childrenSnap.empty)
      throw new Error(
        "소카테고리가 있는 카테고리는 다른 카테고리 밑으로 옮길 수 없습니다.",
      );
  }

  await updateDoc(doc(db, COLLECTION, id), {
    ...patch,
    ...(nextParentId !== undefined ? { parentId: nextParentId } : {}),
    updatedAt: serverTimestamp(),
  });
}

export async function deleteCollection(id: string) {
  const childrenSnap = await getDocs(
    query(collection(db, COLLECTION), where("parentId", "==", id)),
  );
  if (!childrenSnap.empty)
    throw new Error(
      "소카테고리가 있어 삭제할 수 없습니다. 소카테고리를 먼저 옮기거나 삭제하세요.",
    );
  await deleteDoc(doc(db, COLLECTION, id));
}

/** 슬러그 자동 생성 (한국어 이름 → 영문 hash 또는 기본값) */
export function suggestSlug(name: string): string {
  const cleaned = name
    .toLowerCase()
    .replace(/[^a-z0-9가-힣\s-]/g, "")
    .trim()
    .replace(/\s+/g, "-");
  // 한글 포함이면 빈 슬러그 가능 — 사용자 직접 입력 유도
  if (!/^[a-z0-9-]+$/.test(cleaned)) return "";
  return cleaned;
}

// ---------------------------------------------------------------------
// 소카테고리 트리 헬퍼 (순수 함수 — Firestore 접근 없음)
// ---------------------------------------------------------------------

/** buildCollectionTree 결과 — 최상위 항목에 소카테고리(children) 가 붙은 형태 */
export interface CollectionTreeItem extends ShopCollection {
  /** 소카테고리 목록 (입력 순서 = order 정렬 순서). 깊이 2단계까지만 */
  children: ShopCollection[];
}

/**
 * 컬렉션 목록을 부모 → 소카테고리(children) 트리로 묶는다.
 *
 * - 최상위 배열과 children 모두 입력 순서(listCollections 의 order 정렬)를 유지.
 * - 부모가 목록에 없는 자식(부모 비공개·삭제·오타)은 최상위로 취급해
 *   메뉴에서 사라지지 않게 한다.
 * - parentId 가 자기 자신이거나 순환(A→B→A)으로 꼬인 데이터가 있어도
 *   무한 루프 없이, 누락 없이 전부 화면에 띄운다.
 */
export function buildCollectionTree(
  collections: ShopCollection[],
): CollectionTreeItem[] {
  const byId = new Map(collections.map((c) => [c.id, c]));

  // 1단계: 각 컬렉션이 "어떤 최상위의 자식으로 붙을지" 결정.
  //   - parentId 없음/빈 문자열 → 최상위
  //   - parentId 가 자기 자신 → 최상위 (꼬인 데이터)
  //   - parentId 가 목록에 없는 문서 → 최상위 (부모가 비공개·삭제됨)
  //   - 부모가 될 항목의 parentId 가 목록 안의 다른 문서를 가리키면
  //     (부모도 어딘가의 자식 = 3단계 이상 / 순환) → 그 항목도 최상위.
  const attachTo = new Map<string, ShopCollection>();
  for (const c of collections) {
    const pid = normalizeParentId(c);
    if (!pid || pid === c.id) continue;
    const parent = byId.get(pid);
    if (!parent) continue;
    const grand = normalizeParentId(parent);
    if (grand && byId.has(grand) && grand !== parent.id) continue;
    attachTo.set(c.id, parent);
  }

  // 2단계: 자식을 부모별로 모은 뒤, 자식이 아닌 항목을 최상위로 내보낸다.
  const childrenOf = new Map<string, ShopCollection[]>();
  const childIds = new Set<string>();
  for (const c of collections) {
    const parent = attachTo.get(c.id);
    if (!parent) continue;
    childIds.add(c.id);
    const arr = childrenOf.get(parent.id);
    if (arr) arr.push(c);
    else childrenOf.set(parent.id, [c]);
  }
  return collections
    .filter((c) => !childIds.has(c.id))
    .map((c) => ({ ...c, children: childrenOf.get(c.id) ?? [] }));
}

/**
 * 부모 컬렉션의 productIds 뒤에 소카테고리들의 productIds 를
 * 자식 순서대로 이어 붙이고 중복을 제거한다.
 * 과거 데이터에 부모·자식 중복 등록이 있어도 한 번만 노출.
 */
export function mergeCollectionProductIds(
  parent: ShopCollection,
  children: ShopCollection[],
): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const c of [parent, ...children]) {
    for (const pid of c.productIds) {
      if (seen.has(pid)) continue;
      seen.add(pid);
      out.push(pid);
    }
  }
  return out;
}
