import { PromotionDetail, promotionMetadata } from "@/components/public/promotion-detail";
export function generateMetadata({ params }) {
  return promotionMetadata("restaurant", params);
}
export default function Page({ params }) {
  return <PromotionDetail business="restaurant" params={params} />;
}
