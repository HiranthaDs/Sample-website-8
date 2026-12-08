import { redirect } from "next/navigation";

import { safeAdminDestination } from "@/lib/auth/admin-destination";

export default async function LegacyAdminMfaPage({ searchParams }) {
  const query = await searchParams;
  redirect(safeAdminDestination(query?.next));
}
