import { PromotionDetail, promotionMetadata } from "@/components/public/promotion-detail";
export function generateMetadata({ params }) {
  return promotionMetadata("cosmetics", params);
}
export default function Page({ params }) {
  return <PromotionDetail business="cosmetics" params={params} />;
}
