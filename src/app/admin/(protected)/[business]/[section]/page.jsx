import { BusinessModulePage } from "@/components/admin/business-module-page";
import { getEditorConfig } from "@/features/editorial/config";
import { EditorialPage } from "@/features/editorial/editor-page";

export default async function AdminBusinessModuleRoute({ params, searchParams }) {
  const { business, section } = await params;
  if (section === "website" || getEditorConfig(business, section)) {
    return <EditorialPage businessCode={business} section={section} query={await searchParams} />;
  }
  return (
    <BusinessModulePage businessCode={business} section={section} query={await searchParams} />
  );
}
