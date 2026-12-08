import { PromotionDetail, promotionMetadata } from "@/components/public/promotion-detail";
export function generateMetadata({ params }) {
  return promotionMetadata("villa", params);
}
export default function Page({ params }) {
  return <PromotionDetail business="villa" params={params} />;
}
