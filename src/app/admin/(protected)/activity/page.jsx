import Link from "next/link";
import { requireAdmin, getScopedBusiness } from "@/lib/auth/require-admin";
import { ActivityReport } from "@/features/admin/activity-report";
import { workspaceConfig } from "@/lib/admin/workspace-config";

export default async function WorkspaceActivity({ searchParams }) {
  const admin = await requireAdmin();
  const query = await searchParams;
  const codes = Object.keys(workspaceConfig).filter(
    (code) => admin.isSuperAdmin || admin.memberships.some((row) => row.businesses?.code === code),
  );
  const code = codes.includes(query.business) ? query.business : codes[0];
  const business = code && (await getScopedBusiness(admin, code));
  return (
    <section className="mx-auto max-w-5xl">
      <h1 className="font-display text-4xl font-bold">Activity log</h1>
      <nav aria-label="Activity workspace" className="my-6 flex flex-wrap gap-2">
        {codes.map((key) => (
          <Link
            key={key}
            href={"?business=" + key}
            aria-current={key === code ? "page" : undefined}
            className="rounded-full border bg-white px-5 py-3 aria-[current=page]:bg-yellow-200"
          >
            {workspaceConfig[key].name}
          </Link>
        ))}
      </nav>
      {business && (
        <ActivityReport
          supabase={admin.supabase}
          business={business}
          query={query}
          pagePrefix={"?business=" + code + "&page="}
        />
      )}
    </section>
  );
}
