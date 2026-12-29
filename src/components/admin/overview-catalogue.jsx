import { editorialPermissions, workspaceItems } from "@/features/editorial/admin-data";
import { getEditorConfig } from "@/features/editorial/config";
import { OverviewCards } from "./overview-cards";

export async function OverviewCatalogue({ admin, business }) {
  const section = { villa: "rooms", restaurant: "menu", cosmetics: "products" }[business.code];
  const [catalog, offers] = await Promise.all(
    [section, "offers"].map((name) =>
      editorialPermissions(admin, business.id, getEditorConfig(business.code, name)),
    ),
  );
  if (!catalog.read && !catalog.write) return null;
  let items;
  try {
    items = await workspaceItems(admin.supabase, business);
  } catch {
    return <p role="alert">The catalogue could not be loaded. Refresh to try again.</p>;
  }
  return (
    <OverviewCards
      business={business.code}
      section={section}
      items={items}
      canEdit={catalog.write}
      canOffer={offers.write}
    />
  );
}
