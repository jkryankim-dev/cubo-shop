import type { Metadata } from "next";
import BundlesView from "./bundles-view";

export const metadata: Metadata = {
  title: "번들",
  description:
    "피규어를 구성해 묶은 번들 상품을 도매가로 만나보세요.",
};

export default function BundlesPage() {
  return <BundlesView />;
}
