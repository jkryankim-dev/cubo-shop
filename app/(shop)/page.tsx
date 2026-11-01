import { HomeSections } from "@/components/shop/home-sections";

/**
 * 메인 페이지. 문구·배너는 shop_site_settings/home 설정 기반이라
 * 로딩·렌더 로직은 클라이언트 컴포넌트(HomeSections)가 담당합니다.
 */
export default function HomePage() {
  return <HomeSections />;
}
