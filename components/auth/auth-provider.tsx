"use client";

import {
  createContext,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";
import { onAuthStateChanged, type User } from "firebase/auth";

import { auth } from "@/lib/firebase";
import { getCustomerProfile, isShopAdmin } from "@/lib/auth";
import { SALES_REF_EVENT, hasSalesRefCookie } from "@/lib/sales-ref";
import type { ShopCustomer } from "@/types";

interface AuthContextValue {
  /** Firebase Auth user (로그인 상태 판단) */
  user: User | null;
  /** Firestore shop_customers 프로필 */
  profile: ShopCustomer | null;
  /** 관리자 여부 */
  admin: boolean;
  /** 첫 로딩 중 (true 일 때는 깜빡임 방지를 위해 UI 가드) */
  loading: boolean;
  /**
   * 사업자 회원 + 사업자등록증 승인 완료 상태.
   * true 인 회원만 **결제 가능** (관리자는 별도).
   *
   * 판정 조건 (둘 중 하나):
   *   1) cubo-shop 자체 가입: grade='business' + businessLicense.status='approved'
   *   2) ERP 비가맹 마이그레이션: erpEntityId 존재 (ERP 가 이미 승인한 회원)
   */
  approvedBusiness: boolean;
  /**
   * **가격 노출** 권한.
   * - approvedBusiness 인 로그인 회원
   * - 또는 ?ref=<code> 영업링크로 들어온 익명 방문자 (쿠키 보유)
   */
  canViewPrice: boolean;
  /** 프로필을 다시 읽어옴 (사업자등록증 업로드 후 등) */
  refreshProfile: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<ShopCustomer | null>(null);
  const [admin, setAdmin] = useState(false);
  const [loading, setLoading] = useState(true);

  async function loadProfile(uid: string) {
    const [p, isAdmin] = await Promise.all([
      getCustomerProfile(uid),
      isShopAdmin(uid),
    ]);
    setProfile(p);
    setAdmin(isAdmin);
  }

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (u) => {
      setUser(u);
      if (u) {
        try {
          await loadProfile(u.uid);
        } catch (err) {
          console.error("[auth] 프로필 로드 실패:", err);
          setProfile(null);
          setAdmin(false);
        }
      } else {
        setProfile(null);
        setAdmin(false);
      }
      setLoading(false);
    });
    return () => unsub();
  }, []);

  async function refreshProfile() {
    if (!user) return;
    await loadProfile(user.uid);
  }

  const approvedBusiness =
    profile?.grade === "business" &&
    (profile?.businessLicense?.status === "approved" ||
      !!profile?.erpEntityId);

  // ?ref 쿠키 보유 익명 방문자도 가격 노출. SSR 안전을 위해 클라이언트 마운트 후에 평가.
  const [hasRef, setHasRef] = useState(false);
  useEffect(() => {
    const sync = () => setHasRef(hasSalesRefCookie());
    sync();
    // 영업링크 코드는 서버 검증 뒤 늦게 저장되므로 저장 시점에도 재평가
    window.addEventListener(SALES_REF_EVENT, sync);
    return () => window.removeEventListener(SALES_REF_EVENT, sync);
  }, [user]); // user 변경 시 재평가 (anon → 회원 등)

  const canViewPrice = approvedBusiness || (!!user && hasRef);

  return (
    <AuthContext.Provider
      value={{
        user,
        profile,
        admin,
        loading,
        approvedBusiness,
        canViewPrice,
        refreshProfile,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error("useAuth 는 AuthProvider 내부에서만 사용 가능합니다.");
  }
  return ctx;
}
