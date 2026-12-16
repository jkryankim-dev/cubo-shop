# CUBO Shop — 프로젝트 영구 메모리

## 프로젝트 개요
- B2C 한국 인터넷 쇼핑몰 (인형뽑기 매장용 굿즈 도매·소매)
- 호스팅: Netlify (도메인 별도 — 추후 연결)
- 자매 프로젝트: **cuboerp** (같은 오너의 ERP, 같은 Firebase 프로젝트 공유)

## 개발 명령어
패키지 매니저는 **pnpm** (Node 20+). 모든 명령은 프로젝트 루트에서 실행.

| 목적 | 명령 |
|---|---|
| 개발 서버 (Webpack, HMR) | `pnpm dev` — `next dev --webpack`, http://localhost:3000 |
| 프로덕션 빌드 | `pnpm build` — Netlify 도 이걸 실행. 푸시 전 로컬 검증에 사용 |
| 빌드 결과 실행 | `pnpm start` |
| Lint | `pnpm lint` — `eslint` (`eslint-config-next`) |
| 타입 체크 | `pnpm exec tsc --noEmit` (별도 script 없음, strict 모드) |

- **테스트 프레임워크 없음.** 검증은 `pnpm build` + `pnpm lint` + 실제 화면 확인으로 대체.
- 커밋·푸시 정책은 아래 "푸시 정책" 참고 — 함부로 푸시 금지.
- Netlify 는 `pnpm build` / publish `.next`, `@netlify/plugin-nextjs` 사용 (`netlify.toml`).

## 사용자 (오너) 프로필
- 코딩·인프라 초보자
- 항상 **쉬운 한국어** 로 설명
- 기술 용어는 첫 등장 시 괄호로 짧게 풀이
- 변경 제안 시: *무엇을 바꾸는지* 한 문장 → 명령
- 부작용 (운영 영향, 되돌리기 어려움) 선제적 안내
- **커밋·푸시 직전엔 항상 "Netlify 배포 태울지" 먼저 묻기**
  - 스킵이면 메시지에 `[skip netlify]` 포함 (예: `docs: README 수정 [skip netlify]`)

## 푸시 정책 — 개발 단계 (홈페이지 완성 전)

> ⚠️ **현재 상태: 개발 단계.** 홈페이지가 완성되기 전까지는 함부로 푸시하지 않는다.

규칙:
- **자동 푸시 금지** — 작업이 끝나도 임의로 `git push` 하지 말 것
- 푸시는 사용자가 **명시적으로 "푸시"·"커밋·푸시"·"올려"** 같은 단어로 요청한 경우에만 수행
- "이대로 진행해줘" / "다음 작업해줘" 같은 일반 진행 지시는 푸시 승인이 **아님**
- 코드 변경 / 로컬 빌드 검증 / 커밋까지는 가능하되, 푸시 전에 사용자에게 변경 요약을 보고하고 명시 승인 대기
- 사용자가 "이전처럼 푸시까지 알아서" 같은 명시적 일괄 승인을 다시 주면 그때부터 다시 자동 푸시 가능
- 홈페이지 정식 오픈 시점에 본 룰을 갱신할 것

## 기술 스택 (cuboerp 와 동일 — 학습 비용 0)
- **Next.js 16** (App Router, Webpack dev) — `next dev --webpack`
- **React 19**
- **TypeScript 5 strict**
- **Tailwind CSS v4** + **Shadcn/UI** (Radix Primitives)
- **Firebase 12** (Web SDK + Admin SDK)
- **pnpm** (Node 20+)
- **Sentry** 모니터링 (추후)
- **Netlify** 배포 (자동 빌드, 시크릿 스캐너 false-positive 대응 필요)

## 브랜드 컬러 (매장 컨셉 기반)
| 역할 | HEX | Tailwind 클래스 |
|---|---|---|
| Mint (매장 벽) | `#7FD9C7` | `bg-brand-mint` 또는 `bg-accent` |
| Pink (CUBO 로고색, primary) | `#E91E63` | `bg-brand-pink` 또는 `bg-primary` |
| Red (도어/창틀, destructive) | `#E63946` | `bg-brand-red` 또는 `bg-destructive` |

CSS 변수 정의 위치: `app/globals.css`

## DB 공유 원칙 — 절대 어기지 말 것

cuboerp 와 **동일한 Firebase 프로젝트** 를 공유합니다.

### ERP 소유 컬렉션 (cuboerp 가 관리)
| 컬렉션 | 권한 |
|---|---|
| `products` | **거의 모든 필드 읽기만**. 노출 조건 = ERP 의 `tags` 에 `'ON'` 포함, `isDeleted/hidden` 한 번 더 체크. 단가는 `priceA ?? defaultPrice` |
| `products.manufacturer`, `products.origin` | **cubo-shop /admin/product-info 에서 Admin SDK Server Action 으로 patch 가능 (관리자만, 화이트리스트)**. 미입력 시 상품 상세에서 "중국" 으로 노출. 그 외 모든 필드는 ERP 단일 진실 |
| `products.stock` | **주문 생성 시점에 cubo-shop 서버 SDK 트랜잭션으로 차감**, 결제 실패/취소 시 트랜잭션으로 복원. ERP 의 자체 흐름 (입고·조정·반품) 은 ERP 가 처리 |
| `orders`, `users`, `entities` 등 기타 ERP 컬렉션 | **접근 금지** (cubo-shop 은 위 `products` 화이트리스트 외 ERP 컬렉션 미접근) |

> `priceB` / `priceC` / `priceCOST` 는 B2B 단가 — 쇼핑몰에서 무시.
>
> `products` 에 새 화이트리스트 필드를 추가할 일이 생기면 반드시 ERP 측과
> 사전 합의 후 `lib/actions/products.ts` 의 `updateProductMetaAction` 에 추가.

### 쇼핑몰 전용 컬렉션 (모두 `shop_` 접두사)
| 컬렉션 | 용도 |
|---|---|
| `shop_customers/{uid}` | 일반 고객 회원 (Firebase Auth uid 기준) |
| `shop_orders/{orderId}` | 쇼핑몰 주문 (ERP `orders` 와 별개) |
| `shop_carts/{uid}` | 장바구니 (선택, localStorage 우선) |

쇼핑몰 `firestore.rules` 는 `shop_*` 컬렉션만 다룰 것 (ERP rules 와 충돌 X). ERP rules 는 cuboerp 세션에서 따로 갱신.

## 핵심 도메인 사항
- **결제 수단**: **무통장입금(회사 법인계좌) 단일 운영**. PG(토스페이먼츠 등) 미사용.
- **결제 자격**: 사업자 회원 + 사업자등록증 `approved` 상태만 결제 가능 (비회원·일반 회원·미승인 사업자 모두 차단)
- **가격 노출**: 위 사업자 승인 회원에게만 표시. 그 외에는 ProductCard·상품 상세·장바구니 어디서도 가격 숨김
- **회사 법인계좌**: `/admin/settings` 에서 관리자가 직접 입력 → `shop_site_settings/payment` 에 저장 → 주문 시 스냅샷이 주문에 박힘
- **회원가입**: Firebase Auth (이메일 / 카카오·네이버 소셜은 추후)
- **배송**: 일반 택배 — 송장번호 입력형. **당일 출고는 오후 2시 이전 입금 확인(paid) 건만**
- **통화/언어**: 한국어 라벨, ₩ 통화, 천단위 콤마, 모바일 반응형 필수
- **홈 문구·배너**: `/admin/settings/home` 에서 관리자가 편집 → `shop_site_settings/home` 에 저장. 기본값은 `lib/site-settings.ts` 의 `DEFAULT_HOME_SETTINGS` (문서가 없거나 일부 필드만 있으면 깊은 병합으로 기본 문구 보장)
- **브랜딩(로고·사이트명·글꼴·색상)**: `/admin/settings/branding` 에서 편집 → `shop_site_settings/branding` 에 저장. 기본값은 `lib/branding.ts` 의 `DEFAULT_BRANDING`/`FONT_PRESETS`, 전역 적용은 `components/shop/branding-provider.tsx` (CSS 변수 런타임 오버라이드). 로고 이미지는 Storage `shop-branding/` 경로 (이미지 2MB 이하)
- **포켓몬카드 컬렉션**: 고정 ID 는 `lib/collections.ts` 의 `POKEMON_COLLECTION_ID` (`"pokemon-card"`) — 홈 스포트라이트·헤더 고정 메뉴가 이 값을 사용

## 주문·결제 정책
- **재고 차감 시점**: 주문 생성 시 (status=pending) 트랜잭션으로 즉시 차감 (홀드)
- **`pending` 의 의미 = "주문 접수"** (PG 결제 대기 X). 쿠보몰 화면 라벨도 "주문 접수".
- **시간 경과로 상태를 자동 변경하지 말 것** — 2026-08 에 6시간 미입금 자동취소를 폐지했다.
  (`cleanupExpiredOrdersAction` 삭제, `expiresAt` 기록 중단.) 되살리면 ERP 의 접수대기 주문과
  재고가 어긋난다.
- **상태 흐름**: `pending` → `paid` → `preparing` → `shipped` → `delivered` (또는 `cancelled` / `refunded`)
- **paid 마킹**: 관리자가 입금 확인 후 **`/admin/orders/{id}` 주문 상세의 상태 드롭다운** 에서 변경.
  (`/admin/payments` 는 집계 전용 — 2026-07 에 마킹 버튼 제거됨)
- **고객 취소**: 마이페이지에서 `pending` 주문 직접 취소 가능 → 재고 복원 + `cancelled`

## ERP 동기화
- cubo-shop 의 `shop_orders` 가 단일 진실. cuboerp 가 onSnapshot 으로 read.
- cuboerp 의 주문 관리 화면 표시명: **"쿠보몰 (주문자 상호명)"**
- cubo-shop 은 ERP 의 `orders` 컬렉션을 직접 쓰지 않음 (cuboerp 가 자기 시스템에 미러링)
- **주문 생성 시 + 상태가 바뀔 때마다** webhook (`ERP_SYNC_URL`) 호출 — cron 폴링 X.
  ERP 쪽엔 폴링이 없어서 **이 호출이 유일한 트리거** 다. 빠뜨리면 관리자가 ERP 에서
  수동 동기화 버튼을 눌러야 한다 (2026-08-11 실제 사고).
- ERP 는 payload 의 `trigger` 로 분기하지 않고 `shop_orders` 를 전수 재스캔한다 (멱등).
  → **신호를 보내는 것 자체가 동기화.** 새 상태 전환을 추가하면 webhook 호출도 같이 붙일 것.
- ERP 는 `pending` 주문을 **접수대기(PENDING)** 로 미러링한다 (2026-08-11~).

## ERP 연계성 — 항상 우선 고려 (필독)

> 두 시스템이 같은 Firebase 를 공유하므로, cubo-shop 의 모든 데이터·정책 변경은
> ERP 가 받아 처리할 수 있어야 합니다. 모순/누락 시 운영 데이터 손상 위험.

작업 시 체크:
- **데이터 모델 변경** (`shop_orders`/`shop_customers`/`shop_collections` 등) — ERP 의 미러링·검증 로직과 호환되는지 즉시 검토
- **노출/판매 정책 변경** (예: ON 태그 게이트, 컬렉션 큐레이션 게이트, 비회원 결제 활성화) — ERP 가 다른 가정으로 동작하지 않는지 확인
- **Server Action / webhook 시그니처 변경** — ERP 의 호출 코드도 같이 갱신 필요
- **공급자 정보·세금계산서 정책 변경** — ERP 의 회계 흐름·팝빌 발행 매핑 영향
- **재고 트랜잭션 시점/방식 변경** — ERP 자체 입고·조정 흐름과 충돌 여부

**원칙**: cubo-shop 측 변경이 ERP 에 영향을 미칠 가능성이 조금이라도 있으면, 사용자가 cuboerp 세션에 그대로 붙여넣을 수 있는 **연계 프롬프트(인터페이스 변경 요약)** 를 답변과 함께 제공할 것. 사용자가 잊지 않도록 대신 챙겨주는 게 본 어시스턴트의 역할.

## 법적 요건 (푸터 필수 표시)
- 사업자 정보: 사업자등록번호, 통신판매업번호, 대표자, 주소, 연락처, 메일
- 이용약관 페이지
- 개인정보처리방침 페이지

## 코드 컨벤션
- **TS strict** — `any` 도입 시 주석으로 사유 명시
- 클라이언트 컴포넌트 상단에 `"use client";`
- 한국어 라벨/메시지가 기본
- 커밋 메시지: 한국어 prefix `feat:` `fix:` `refactor:` `docs:` `chore:`

## 코딩 행동 지침 (작업 방식)

> 자주 저지르기 쉬운 LLM 실수를 줄이는 원칙. 자명한 작은 작업엔 판단껏, 그 외엔 반드시 따를 것.

### 1. 코딩 전에 생각 (Think Before Coding)
- **가정을 명시.** 불확실하면 코드 작성 전에 질문.
- 여러 해석이 가능하면 **모두 제시 후 사용자 선택** — 혼자 정하지 말 것.
- 더 단순한 길이 있으면 말할 것. 합리적 push back 환영.
- 헷갈리면 멈추고 무엇이 헷갈리는지 명시 → 질문.

### 2. 단순함 우선 (Simplicity First)
- 요청 외 기능·추상화·"유연성" 추가 금지.
- 일어날 수 없는 시나리오의 에러 처리 금지.
- 200줄로 쓴 게 50줄로 가능하면 다시 쓸 것.
- "선임 엔지니어가 과하다고 할까?" — 그렇다면 단순화.

### 3. 외과적 변경 (Surgical Changes)
- 요청과 무관한 인접 코드·주석·포맷팅 "개선" 금지.
- 기존 스타일에 맞출 것 (내가 다르게 했을 거라도).
- 내 변경이 만든 고아 (사용 안 되게 된 import/변수/함수) 만 제거.
- 기존부터 죽어있던 코드는 알리기만, 삭제 X.
- 테스트: **변경된 모든 줄이 사용자 요청에 직접 연결되는가?**

### 4. 목표 주도 실행 (Goal-Driven Execution)
- 검증 가능한 목표로 변환 ("X 추가" → "X 가 동작하는지 확인할 방법" 까지 포함).
- 다단계 작업은 짧은 계획 명시 후 진행: `1. [단계] → 검증: [확인]`

## 폴더 구조
```
app/
  (shop)/        — 일반 고객용 (홈, 상품목록, 상품상세, 장바구니, 결제, 마이페이지)
  (auth)/        — 로그인/회원가입
  api/           — 결제 콜백, 웹훅 등
components/
  shop/          — 상품 카드, 장바구니 등
  ui/            — shadcn 컴포넌트
lib/
  firebase.ts        — 클라이언트 SDK (Auth + Firestore, read-only 원칙)
  firebaseAdmin.ts   — 서버 SDK (Lazy init, 결제·웹훅용)
  utils.ts           — cn() 헬퍼
  actions/checkout.ts — 무통장입금 주문·재고 트랜잭션 (PG 미사용)
types/index.ts       — Product, ShopOrder, ShopCustomer 등
```

## 코드 아키텍처 (핵심 흐름 — 여러 파일을 걸쳐야 이해되는 부분)

### 두 개의 Firebase SDK 경계 (제일 중요)
- `lib/firebase.ts` — **클라이언트 Web SDK** (`db`/`auth`/`storage`). Firestore Rules(`isAdmin()` 등)로 보호되는 read/write 만. ERP `products` 는 read-only.
- `lib/firebaseAdmin.ts` — **서버 Admin SDK** (lazy init, `ignoreUndefinedProperties`). `"use server"` / Route Handler 에서만 import. 클라이언트에서 import 금지. **ERP 데이터에 쓰는 유일한 통로**이며 허용된 쓰기는 딱 둘: ① 결제 시 `products.stock` 트랜잭션 차감/복원 ② `products.manufacturer`/`origin` 화이트리스트 patch.

### 상품 노출은 단일 진입점 — `lib/visibility.ts`
- 노출 판정은 **항상** `isShoppableProduct()` 만 호출 (목록/검색/상세/추천 어디서든). 조건: `isDeleted`/`hidden` 아님 + `tags` 에 `'ON'` 포함.
- 카탈로그(`getPublicProducts` in `lib/products.ts`) 는 여기에 **한 겹 더** 얹음: `shop_collections` 중 하나 이상에 등록된 상품만 노출 (관리자 큐레이션 게이트). `shop_safety_stocks` 를 join 해 `effectiveStock = stock − safetyStock` 로 품절 판정.
- 노출가 = `getDisplayPrice()` = `priceA ?? defaultPrice`. **이 함수는 UI 표시가와 서버 결제 금액 계산에 동일하게 쓰여야** cubo-shop↔ERP `totalAmount` 가 일치. `priceB/C/COST` 는 무시.

### 인증 & 권한 게이트 — `components/auth/auth-provider.tsx`
- 한국형 ID/PW 를 Firebase Auth(이메일) 위에 얹음: `loginId → ${loginId}@cubo.shop.local` 가짜 이메일(`lib/auth.ts`). 실제 프로필은 `shop_customers/{uid}`.
- `useAuth()` 가 노출하는 두 파생 플래그가 정책의 핵심:
  - **`approvedBusiness`** (결제 자격): `grade==='business'` + (`businessLicense.status==='approved'` **또는** `erpEntityId` 존재 = ERP 비가맹 마이그레이션 회원). 이 조건은 서버 `createPendingOrderAction` 에도 **똑같이 하드코딩**돼 있음 — 한쪽 바꾸면 반드시 양쪽 동기화.
  - **`canViewPrice`** (가격 노출): `approvedBusiness` 이거나, `?ref=` 영업링크 쿠키를 가진 로그인 사용자.
- 관리자 = `shop_admins/{uid}` 문서 존재. 클라이언트는 Rules 로, 서버 액션은 `verifyAdmin(idToken)` 로 검증.

### 결제·주문 상태 기계 — `lib/actions/checkout.ts` (무통장입금 단일)
- `createPendingOrderAction`: 사업자 승인 검증 → **하나의 트랜잭션**에서 전 품목 재고 차감 + `shop_orders` 생성(`status='pending'`). ⚠️ Firestore 트랜잭션은 "모든 읽기 → 모든 쓰기" 강제라 품목별 read/write 를 섞으면 실패 — 그래서 1단계 `getAll` 로 전부 읽고 2단계에서 검증·쓰기. 주문에 회사계좌 스냅샷(`shop_site_settings/payment`)을 박음.
- 상태: `pending →(관리자 입금확인)→ paid → preparing → shipped → delivered` / `cancelled` / `refunded`. `manuallyMarkPaidAction` 이 paid 마킹, `adminUpdateOrderAction` 이 송장·발송.
- pending 은 6시간 유효 → `cleanupExpiredOrdersAction` 이 만료분 `cancelled` + 재고 복원.
- **부작용은 모두 best-effort**(try/catch, 실패해도 주문 흐름 무영향): 알림톡(`lib/alimtalk.ts`, 팝빌), ERP webhook(`notifyErpOrderSync` → `ERP_SYNC_URL`, `payment-confirm`/`shipped` 트리거). `shipped` 훅 시점에 ERP 가 전자세금계산서 발행.

### 관측성
- 전역 오류 수집 → `shop_error_logs`. 서버는 `lib/error-logger.ts`, 클라이언트는 `lib/log-client-error.ts` → `app/api/log-error/route.ts` (window.onerror/unhandledrejection/`global-error.tsx`). `/admin/error-logs` 에서 조회. Sentry 는 env 채워질 때만 활성(`next.config.ts`).

## 절대 금지
- ERP 의 `firestore.rules` / `orders` / `users` / `entities` 컬렉션 직접 수정 또는 (읽기 외) 접근
- `.env*` 커밋 (`.env.local.example` 만 예외 — `.gitignore` 의 `!.env*.example` negation)
- 운영 데이터 함부로 변경 (테스트는 별도 컬렉션 prefix 등으로)

@AGENTS.md
