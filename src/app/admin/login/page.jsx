import "@/components/admin/studio.css";
import { SitePhotograph } from "@/components/public/site-photograph";
import Link from "next/link";

import { Logo } from "@/components/brand/logo";
import {
  adminPortals,
  portalForDestination,
  safeAdminDestination,
} from "@/lib/auth/admin-destination";
import { LoginForm } from "./login-form";

export const metadata = { title: "Admin Login", robots: { index: false, follow: false } };

export default async function AdminLoginPage({ searchParams }) {
  const query = await searchParams;
  const next = safeAdminDestination(query?.next);
  const explicitPortal = adminPortals.find(({ code }) => code === query?.portal)?.code;
  const selected =
    query?.portal === "choose"
      ? null
      : query?.portal === "owner"
        ? "owner"
        : (explicitPortal ?? portalForDestination(next));
  const portalName =
    selected === "owner" ? "Owner" : adminPortals.find(({ code }) => code === selected)?.label;

  return (
    <main id="main-content" className="admin-entry">
      <section className="admin-entry-brand">
        <Logo className="text-white [&_span]:text-white" />
        <div>
          <p className="admin-entry-kicker">Yellow Girl</p>
          <h1>
            Business
            <br />
            administration
          </h1>
        </div>
        <Link href="/">Back to the Yellow Girl website</Link>
      </section>
      <section className="admin-entry-panel">
        <div className="admin-entry-card">
          <h2>{selected ? portalName + " sign-in" : "Choose your portal"}</h2>
          {query?.error === "access_denied" && (
            <p role="alert" className="mt-4 rounded-lg bg-red-50 p-3 text-sm text-red-900">
              This account does not have active administrator access.
            </p>
          )}
          {selected ? (
            <>
              <form method="get" action="/admin/login">
                <input type="hidden" name="next" value={next} />
                <button name="portal" value="choose" className="admin-entry-back">
                  Change portal
                </button>
              </form>
              <LoginForm portal={selected} nextPath={next} />
            </>
          ) : (
            <>
              <p className="mt-2 text-[var(--muted)]">Select the business you manage.</p>
              <form method="get" action="/admin/login">
                <input type="hidden" name="next" value={next} />
                <div className="admin-portal-buttons">
                  {adminPortals.map(({ code, label }) => {
                    return (
                      <button key={code} name="portal" value={code} data-portal={code}>
                        <span aria-hidden="true">
                          <SitePhotograph business={code} variant="feature" />
                        </span>
                        {label}
                      </button>
                    );
                  })}
                </div>
                <button name="portal" value="owner" className="admin-entry-back">
                  Owner sign-in
                </button>
              </form>
            </>
          )}
        </div>
      </section>
    </main>
  );
}
