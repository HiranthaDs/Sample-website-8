import { notFound } from "next/navigation";

import {
  BusinessSectionPage,
  businessSectionMetadata,
} from "@/components/public/business-section-page";

const sections = new Set(["offers", "packages", "events", "gallery", "about", "contact"]);

export async function generateMetadata({ params }) {
  const { section } = await params;
  return sections.has(section) ? businessSectionMetadata("restaurant", section) : {};
}

export default async function Page({ params }) {
  const { section } = await params;
  if (!sections.has(section)) notFound();
  return <BusinessSectionPage business="restaurant" section={section} />;
}
