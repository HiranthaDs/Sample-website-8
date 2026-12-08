import {
  BedDouble,
  BookOpenText,
  ExternalLink,
  FileText,
  Gift,
  Heart,
  MapPin,
  MessageSquareText,
  Plus,
  ShoppingBag,
  Users,
  UtensilsCrossed,
} from "lucide-react";
import Link from "next/link";

import { WorkspaceNav } from "@/components/admin/workspace-nav";
import { editorialPermissions } from "@/features/editorial/admin-data";
import { getEditorConfig } from "@/features/editorial/config";
import { requireBusinessAccess } from "@/lib/auth/require-admin";
import { getWorkspaceConfig } from "@/lib/admin/workspace-config";
import { formatCurrency, formatDate } from "@/lib/utils";

const businessIcons = {
  restaurant: UtensilsCrossed,
  villa: BedDouble,
  cosmetics: Heart,
};

const moduleIcons = {
  orders: ShoppingBag,
  bookings: BedDouble,
  catalog: BookOpenText,
  customers: Users,
  offers: Gift,
  website: FileText,
  location: MapPin,
};

export async function BusinessWorkspacePage({ businessCode }) {
  const workspace = getWorkspaceConfig(businessCode);
  const admin = await requireBusinessAccess(businessCode);
  const { supabase, business } = admin;
  const BusinessIcon = businessIcons[businessCode];
  const isVilla = businessCode === "villa";

  const mainEditor = { restaurant: "menu", villa: "rooms", cosmetics: "products" }[businessCode];
  const quickEditors = [mainEditor, "offers"];
  const [requests, customers, catalogue, operations, recentResult, quickActions] =
    await Promise.all([
      supabase
        .from("inquiries")
        .select("id", { count: "exact", head: true })
        .eq("business_id", business.id)
        .in("status", ["new", "assigned", "follow_up"]),
      supabase
        .from("customers")
        .select("id", { count: "exact", head: true })
        .eq("business_id", business.id),
      supabase
        .from(isVilla ? "villa_room_types" : "catalog_items")
        .select("id", { count: "exact", head: true })
        .eq("business_id", business.id),
      supabase
        .from(isVilla ? "villa_bookings" : "orders")
        .select("id", { count: "exact", head: true })
        .eq("business_id", business.id)
        .in(
          "status",
          isVilla
            ? ["pending", "contacted", "confirmed", "checked_in"]
            : ["new", "contacted", "confirmed", "preparing", "processing", "ready"],
        ),
      isVilla
        ? supabase
            .from("villa_bookings")
            .select(
              "id, reference, status, customer_name_snapshot, check_in, estimated_total, currency, created_at",
            )
            .eq("business_id", business.id)
            .order("created_at", { ascending: false })
            .limit(5)
        : supabase
            .from("orders")
            .select(
              "id, reference, status, customer_name_snapshot, estimated_total, currency, created_at",
            )
            .eq("business_id", business.id)
            .order("created_at", { ascending: false })
            .limit(5),
      Promise.all(
        quickEditors.map(async (section) => {
          const config = getEditorConfig(businessCode, section);
          const access = await editorialPermissions(admin, business.id, config).catch(() => ({
            write: false,
          }));
          return access.write ? { section, label: config.label } : null;
        }),
      ),
    ]);

  const metrics = [
    { label: "Open requests", value: requests.count ?? "—" },
    { label: isVilla ? "Active stays" : "Active orders", value: operations.count ?? "—" },
    { label: isVilla ? "Room types" : "Catalogue items", value: catalogue.count ?? "—" },
    { label: isVilla ? "Guests" : "Customers", value: customers.count ?? "—" },
  ];
  const operationsModules = new Set(["orders", "bookings", "customers"]);
  const groups = [
    [
      "Website and catalogue",
      workspace.modules.filter((module) => !operationsModules.has(module.slug)),
    ],
    ["Operations", workspace.modules.filter((module) => operationsModules.has(module.slug))],
  ];

  return (
    <div className="mx-auto max-w-7xl">
      <section className="studio-header" style={{ "--workspace-accent": workspace.color }}>
        <div className="flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex min-w-0 items-start gap-4">
            <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-white">
              <BusinessIcon className="size-6" aria-hidden="true" />
            </span>
            <div>
              <h1 className="font-display text-3xl font-black sm:text-4xl">{workspace.name}</h1>
              <p className="mt-2 max-w-2xl">{workspace.description}</p>
            </div>
          </div>
          <Link href={workspace.publicHref} target="_blank" className="view-site">
            View public site <ExternalLink className="size-4" />
          </Link>
        </div>
      </section>

      <WorkspaceNav workspace={workspace} businessCode={businessCode} section="" />
      {quickActions.some(Boolean) && (
        <div className="mb-6 flex flex-wrap gap-2" aria-label="Quick actions">
          {quickActions.filter(Boolean).map(({ section, label }) => (
            <Link
              key={section}
              href={`/admin/${businessCode}/${section}?new=1`}
              className="inline-flex min-h-11 items-center gap-2 rounded-lg bg-[var(--brand)] px-4 font-semibold hover:bg-[var(--brand-strong)]"
            >
              <Plus size={17} aria-hidden="true" /> Add {label.toLowerCase()}
            </Link>
          ))}
        </div>
      )}

      {groups.map(([title, modules]) => (
        <section className="mt-7" key={title}>
          <h2 className="font-display text-xl font-black sm:text-2xl">{title}</h2>
          <div className="mt-3 grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {modules.map((module) => {
              const Icon = moduleIcons[module.icon];
              return (
                <Link
                  key={module.slug}
                  href={`/admin/${businessCode}/${module.slug}`}
                  className="flex items-start gap-3 rounded-xl border border-black/8 bg-white p-4 hover:border-neutral-500"
                >
                  <span
                    className="grid size-10 shrink-0 place-items-center rounded-xl"
                    style={{ backgroundColor: workspace.softColor, color: workspace.color }}
                  >
                    <Icon className="size-5" />
                  </span>
                  <div>
                    <h3 className="font-bold">{module.label}</h3>
                    <p className="mt-1 text-sm text-[var(--muted)]">{module.description}</p>
                  </div>
                </Link>
              );
            })}
          </div>
        </section>
      ))}

      <section aria-label="Workspace totals" className="mt-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
        {metrics.map((metric) => (
          <article key={metric.label} className="rounded-xl border border-black/8 bg-white p-4">
            <p className="text-2xl font-black">{metric.value}</p>
            <p className="mt-1 text-sm text-[var(--muted)]">{metric.label}</p>
          </article>
        ))}
      </section>

      <section className="mt-8 rounded-3xl border border-black/8 bg-white p-6 sm:p-8">
        <div className="flex items-center gap-3">
          <MessageSquareText className="size-5" />
          <h2 className="font-display text-2xl font-black">
            Recent {isVilla ? "booking requests" : "orders"}
          </h2>
        </div>
        <div className="mt-5 grid gap-3">
          {(recentResult.data ?? []).length ? (
            recentResult.data.map((record) => (
              <article
                key={record.id}
                className="flex flex-col gap-3 rounded-2xl border border-[var(--line)] p-4 sm:flex-row sm:items-center"
              >
                <div className="min-w-0 flex-1">
                  <p className="font-bold">{record.reference}</p>
                  <p className="truncate text-sm text-[var(--muted)]">
                    {record.customer_name_snapshot}
                  </p>
                </div>
                <div className="text-sm sm:text-right">
                  <p className="font-semibold capitalize">{record.status.replaceAll("_", " ")}</p>
                  <p className="text-[var(--muted)]">
                    {isVilla && record.check_in
                      ? `Check-in ${formatDate(record.check_in)}`
                      : formatDate(record.created_at)}
                  </p>
                </div>
                <p className="font-bold">
                  {formatCurrency(record.estimated_total, record.currency)}
                </p>
              </article>
            ))
          ) : (
            <p className="rounded-2xl bg-neutral-50 p-6 text-sm text-[var(--muted)]">
              No saved records yet. This workspace will update from the live database.
            </p>
          )}
        </div>
      </section>
    </div>
  );
}
