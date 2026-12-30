import { InstallAppButton } from "@/components/admin/admin-app";
import Image from "next/image";
import { ArrowLeft, ArrowUpRight, ChevronRight, ShieldCheck } from "lucide-react";
import Link from "next/link";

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
    <main id="main-content" className="portal-entry">
      <header className="portal-appbar">
        <Link className="workspace-wordmark" href="/">
          <span>Y</span>Yellow Girl
        </Link>
        <InstallAppButton />
      </header>
      <section className={"portal-surface" + (selected ? " portal-signin" : "")}>
        <div className="portal-heading">
          {selected && (
            <form method="get" action="/admin/login">
              <input type="hidden" name="next" value={next} />
              <button className="settings-section-button" name="portal" value="choose">
                <ArrowLeft size={17} />
                Change portal
              </button>
            </form>
          )}
          {selected && selected !== "owner" && (
            <Image
              src={"/brands/" + selected + ".webp"}
              width={76}
              height={60}
              style={{ objectFit: "contain" }}
              alt=""
            />
          )}
          <h1>{selected ? portalName + " sign-in" : "Choose your portal"}</h1>
          <p>
            {selected
              ? "Sign in to your Yellow Girl workspace."
              : "Select the business you manage."}
          </p>
        </div>
        {query?.error === "access_denied" && (
          <p role="alert" className="rounded-xl bg-red-50 p-4">
            This account does not have active administrator access.
          </p>
        )}
        {selected ? (
          <LoginForm portal={selected} nextPath={next} />
        ) : (
          <form method="get" action="/admin/login">
            <input type="hidden" name="next" value={next} />
            <div className="portal-choices">
              {adminPortals.map(({ code, label }) => (
                <button key={code} aria-label={label} name="portal" value={code} data-portal={code}>
                  <Image
                    src={"/brands/" + code + ".webp"}
                    width={48}
                    height={44}
                    style={{ objectFit: "contain" }}
                    alt=""
                  />
                  <span className="portal-choice-copy">
                    <strong>{label}</strong>
                    <small>
                      {
                        {
                          villa: "Rooms & reservations",
                          restaurant: "Menu & orders",
                          cosmetics: "Products & collections",
                        }[code]
                      }
                    </small>
                  </span>
                  <ChevronRight size={20} />
                </button>
              ))}
            </div>
            <button className="portal-owner" name="portal" value="owner">
              <ShieldCheck size={20} />
              Owner sign-in
              <ChevronRight size={17} />
            </button>
          </form>
        )}
      </section>
      <footer>
        <Link href="/">
          Visit the Yellow Girl website <ArrowUpRight size={15} />
        </Link>
      </footer>
    </main>
  );
}
