import Link from "next/link";
import { SitePhotograph } from "@/components/public/site-photograph";
import { businessThemes } from "@/components/public/business-config";
export function StudioOverview({ summaries, isSuperAdmin }) {
  return (
    <div className="mx-auto max-w-7xl">
      <header className="studio-overview">
        <h1 className="font-display">Business workspaces</h1>
        <p className="mt-2">Choose a business to manage its catalogue, website and requests.</p>
      </header>
      <div className="mt-6 grid gap-5 md:grid-cols-2 xl:grid-cols-3">
        {summaries.map((b) => (
          <Link key={b.id} className="studio-business" href={"/admin/" + b.code}>
            <SitePhotograph business={b.code} variant="feature" />
            <div>
              <h2>{businessThemes[b.code]?.name ?? b.name}</h2>
              <dl className="studio-metrics">
                <div>
                  <dt>Requests</dt>
                  <dd>{b.inquiries}</dd>
                </div>
                <div>
                  <dt>{b.code === "villa" ? "Active stays" : "Active orders"}</dt>
                  <dd>{b.active}</dd>
                </div>
                <div>
                  <dt>Customers</dt>
                  <dd>{b.customers}</dd>
                </div>
              </dl>
            </div>
          </Link>
        ))}
      </div>
      {isSuperAdmin && (
        <section className="mt-8 border-t border-[var(--line)] py-5">
          <h2 className="text-xl font-semibold">Administrator access</h2>
          <Link className="inline-flex min-h-11 items-center underline" href="/admin/users">
            Manage administrators
          </Link>
        </section>
      )}
    </div>
  );
}
