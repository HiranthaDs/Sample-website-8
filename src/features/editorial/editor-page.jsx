import Link from "next/link";
import { notFound } from "next/navigation";
import { ExternalLink, Plus } from "lucide-react";
import { z } from "zod";

import { WorkspaceNav } from "@/components/admin/workspace-nav";
import { Badge } from "@/components/ui/badge";
import { requireBusinessAccess } from "@/lib/auth/require-admin";
import { getWorkspaceConfig } from "@/lib/admin/workspace-config";
import { formatDate } from "@/lib/utils";
import {
  editorialPermissions,
  editorCategories,
  editorOfferTarget,
  editorOfferTargets,
  editorInitialValues,
  editorQuery,
  imagePreviews,
  isMissingEditorColumns,
  recordImages,
  supportsEditorImages,
} from "./admin-data";
import { getEditorConfig, websiteSections } from "./config";
import { EditorForm } from "./editor-form";

const flash = {
  draft: "Draft saved.",
  publish: "Published.",
  unpublish: "Removed from the public site.",
};

function Heading({ workspace, businessCode, title, children }) {
  return (
    <div className="mb-7">
      <Link
        className="inline-flex min-h-11 items-center font-semibold underline underline-offset-4"
        href={"/admin/" + businessCode}
      >
        {workspace.name} workspace
      </Link>
      <h1 className="font-display mt-3 text-4xl font-black sm:text-5xl">{title}</h1>
      {children}
    </div>
  );
}

const statuses = { draft: "Draft", published: "Published", unpublished: "Hidden" };

export async function EditorialPage({ businessCode, section, query }) {
  const workspace = getWorkspaceConfig(businessCode);
  const config = getEditorConfig(businessCode, section);
  if (!workspace || (!config && section !== "website")) notFound();
  const admin = await requireBusinessAccess(businessCode);
  const { supabase, business } = admin;
  const href = "/admin/" + businessCode + "/" + section;
  const label =
    workspace.modules.find((module) => module.slug === section)?.label ??
    websiteSections(businessCode).find(([kind]) => kind === section)?.[1] ??
    config?.label;
  const navigation = (
    <WorkspaceNav
      workspace={workspace}
      businessCode={businessCode}
      section={
        websiteSections(businessCode).some(([kind]) => kind === section) ? "website" : section
      }
    />
  );

  if (section === "website") {
    return (
      <div className="mx-auto max-w-5xl">
        <Heading workspace={workspace} businessCode={businessCode} title="Website" />
        {navigation}
        <div className="grid gap-3 sm:grid-cols-2">
          {websiteSections(businessCode).map(([kind, name]) => (
            <Link
              key={kind}
              className="rounded-xl border border-[var(--line)] bg-white p-5 font-semibold hover:underline"
              href={href.replace(/website$/, kind)}
            >
              {name}
            </Link>
          ))}
        </div>
      </div>
    );
  }

  const access = await editorialPermissions(admin, business.id, config);
  const renderTitle = (children) => {
    const publicSection =
      section === "location"
        ? "contact"
        : section === "categories"
          ? businessCode === "restaurant"
            ? "menu"
            : "products"
          : section;
    return (
      <>
        <Heading workspace={workspace} businessCode={businessCode} title={label}>
          <div className="mt-4 flex flex-wrap items-center gap-2">
            {children}
            <Link
              href={workspace.publicHref + (section === "hero" ? "" : "/" + publicSection)}
              target="_blank"
              className="inline-flex min-h-11 items-center gap-2 rounded-lg border border-[var(--line)] bg-white px-3 text-sm font-semibold hover:bg-neutral-100"
            >
              View public page <ExternalLink size={15} aria-hidden="true" />
            </Link>
          </div>
        </Heading>
        {navigation}
      </>
    );
  };
  if (!access.read && !access.write)
    return (
      <div className="mx-auto max-w-5xl">
        {renderTitle()}
        <p role="alert">Your role cannot access this editor.</p>
      </div>
    );

  const editing = z.uuid().safeParse(query?.edit).data;
  const newRecord = query?.new === "1";
  const singleton = config.single || section === "location";
  const filter =
    !singleton && typeof query?.status === "string" && Object.hasOwn(statuses, query.status)
      ? query.status
      : null;
  const listUrl = (status, pageNumber = 1) => {
    const params = new URLSearchParams();
    if (status) params.set("status", status);
    if (pageNumber > 1) params.set("page", String(pageNumber));
    return params.size ? href + "?" + params : href;
  };
  const rowsQuery = editorQuery(
    supabase,
    business,
    config,
    "id, revision, publication_status, updated_at," +
      (config.siteKind
        ? "draft_content, published_revision"
        : section === "offers"
          ? "title"
          : "name"),
  )
    .neq("publication_status", "archived")
    .order("updated_at", { ascending: false })
    .order("id");
  if (filter) rowsQuery.eq("publication_status", filter);
  const page =
    typeof query?.page === "string" && /^[1-9]\d{0,4}$/.test(query.page) ? Number(query.page) : 1;
  const from = (page - 1) * 25;
  const { data: rows, error } = await rowsQuery.range(from, from + 25);
  if (error)
    return (
      <div className="mx-auto max-w-5xl">
        {renderTitle()}
        <p role="alert">
          {isMissingEditorColumns(error)
            ? "The database update for this editor is not available yet."
            : "Records could not be loaded. Try again."}
        </p>
      </div>
    );

  const id = editing ?? (singleton && page === 1 ? rows[0]?.id : null);
  let record = null;
  if (id) {
    const result = await editorQuery(supabase, business, config)
      .eq("id", id)
      .neq("publication_status", "archived")
      .maybeSingle();
    if (result.error || !result.data)
      return (
        <div className="mx-auto max-w-5xl">
          {renderTitle()}
          <p role="alert">This record is unavailable.</p>
          <Link href={href} className="underline">
            Return to the list
          </Link>
        </div>
      );
    record = result.data;
  }

  const showForm = record || (access.write && (newRecord || singleton));
  const [categories, previews, imagesAvailable, offerTargets, offerTarget] = showForm
    ? await Promise.all([
        config.table === "catalog_items" ? editorCategories(supabase, business) : [],
        imagePreviews(supabase, recordImages(record, config)),
        supportsEditorImages(supabase, business, config),
        config.table === "offers" ? editorOfferTargets(supabase, business) : null,
        config.table === "offers" && record
          ? editorOfferTarget(supabase, business, record.id)
          : null,
      ])
    : [[], [], true, null, null];
  const initialValues = editorInitialValues(config, record);
  if (offerTarget) {
    initialValues.target_type = offerTarget.target_type;
    initialValues.target_id =
      offerTarget.category_id ?? offerTarget.catalog_item_id ?? offerTarget.room_type_id ?? "";
  }

  return (
    <div className="mx-auto max-w-5xl">
      {renderTitle(
        access.write && !singleton && !showForm && (
          <Link
            className="inline-flex min-h-11 items-center gap-2 rounded-lg bg-[var(--brand)] px-4 font-semibold"
            href={href + "?new=1"}
          >
            <Plus size={17} aria-hidden="true" /> Add {config.label.toLowerCase()}
          </Link>
        ),
      )}
      {Object.hasOwn(flash, query?.saved) && (
        <p role="status" className="mb-4 rounded-lg bg-emerald-50 p-4 text-emerald-900">
          {flash[query.saved]}
        </p>
      )}
      {showForm && (
        <section className="mb-6 rounded-2xl border border-[var(--line)] bg-white p-4 sm:p-7">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-xl font-bold">
              {record
                ? (record.draft_content?.title ?? record.name ?? record.title)
                : "New " + config.label.toLowerCase()}
            </h2>
            {!singleton && (
              <a
                href={href}
                className="inline-flex min-h-11 items-center underline underline-offset-4"
              >
                Back to list
              </a>
            )}
          </div>
          {record?.publication_status === "published" && config.siteKind && (
            <p className="mt-2 text-[var(--muted)]">
              Save draft to keep editing while the current version remains public.
            </p>
          )}
          <EditorForm
            key={(record?.id ?? "new") + "-" + (record?.revision ?? 0)}
            config={config}
            section={section}
            business={businessCode}
            record={
              record && {
                id: record.id,
                revision: record.revision,
                publication_status: record.publication_status,
              }
            }
            initialValues={initialValues}
            initialImages={previews}
            categories={categories}
            access={access}
            baseHref={href}
            recordId={record?.id ?? crypto.randomUUID()}
            imagesAvailable={imagesAvailable}
            offerTargets={offerTargets}
          />
        </section>
      )}
      {!singleton && !showForm && (
        <section aria-label={label + " records"} className="grid gap-3">
          <nav aria-label="Filter by status" className="flex flex-wrap gap-2">
            {[[null, "All"], ...Object.entries(statuses)].map(([value, name]) => (
              <Link
                key={name}
                href={listUrl(value)}
                aria-current={filter === value ? "page" : undefined}
                className="inline-flex min-h-11 items-center rounded-lg border border-[var(--line)] bg-white px-3 text-sm font-semibold hover:bg-neutral-100 aria-[current=page]:bg-[var(--ink)] aria-[current=page]:text-white"
              >
                {name}
              </Link>
            ))}
          </nav>
          {rows.slice(0, 25).map((row) => (
            <Link
              key={row.id}
              className="flex min-h-16 items-center justify-between gap-4 rounded-xl border border-[var(--line)] bg-white px-4 py-3 font-semibold hover:border-[var(--ink)]"
              href={href + "?edit=" + row.id}
            >
              <span className="min-w-0 break-words">
                {row.draft_content?.title ?? row.name ?? row.title}
                <span className="mt-1 block text-xs font-normal text-[var(--muted)]">
                  Edited {formatDate(row.updated_at)}
                </span>
              </span>
              <Badge tone={row.publication_status === "published" ? "success" : "neutral"}>
                {statuses[row.publication_status] ?? row.publication_status}
                {row.published_revision &&
                row.publication_status === "published" &&
                row.published_revision !== row.revision
                  ? " · draft changes"
                  : ""}
              </Badge>
            </Link>
          ))}
          {!rows.length && (
            <p className="rounded-xl border border-[var(--line)] bg-white p-5 text-[var(--muted)]">
              {filter ? "No records with this status." : "No records yet."}
            </p>
          )}
          {(page > 1 || rows.length > 25) && (
            <nav aria-label="Record pages" className="flex gap-4">
              {page > 1 && (
                <Link
                  className="inline-flex min-h-11 items-center underline"
                  href={listUrl(filter, page - 1)}
                >
                  Previous
                </Link>
              )}
              {rows.length > 25 && (
                <Link
                  className="inline-flex min-h-11 items-center underline"
                  href={listUrl(filter, page + 1)}
                >
                  Next
                </Link>
              )}
            </nav>
          )}
        </section>
      )}
    </div>
  );
}
