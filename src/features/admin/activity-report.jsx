import Link from "next/link";
import { DownloadReport } from "./download-report";
import { formatDate } from "@/lib/utils";

export async function ActivityReport({ supabase, business, query, pagePrefix = "?page=" }) {
  const page = /^\d{1,5}$/.test(query.page ?? "") ? Math.max(1, Number(query.page)) : 1;
  const { data, error } = await supabase
    .from("audit_logs")
    .select("id, action, entity_type, entity_id, actor_id, created_at")
    .eq("business_id", business.id)
    .order("created_at", { ascending: false })
    .order("id")
    .range((page - 1) * 50, page * 50);
  if (error) return <p role="alert">Activity could not be loaded. Audit permission is required.</p>;
  const rows = data.slice(0, 50);
  return (
    <section className="activity-report">
      <h2>Saved activity</h2>
      <p>
        Database activity is saved automatically. Reports show the actor identifier and Sri Lanka
        time.
      </p>
      <DownloadReport rows={rows} name={`${business.code}-activity-page-${page}`} />
      {rows.map((row) => (
        <article key={row.id} className="booking-record">
          <div>
            <strong>{row.action}</strong>
            <p>
              {row.entity_type} · {row.entity_id}
            </p>
            <p>Actor: {row.actor_id || "Website / system"}</p>
          </div>
          <time dateTime={row.created_at}>
            {formatDate(row.created_at, { dateStyle: "medium", timeStyle: "short" })}
          </time>
        </article>
      ))}
      {!rows.length && (
        <p>No visible activity. Activity is visible only to roles with audit access.</p>
      )}
      <nav aria-label="Activity pages">
        {page > 1 && (
          <Link className="reception-button" href={pagePrefix + (page - 1)}>
            Previous
          </Link>
        )}
        {data.length > 50 && (
          <Link className="reception-button" href={pagePrefix + (page + 1)}>
            Next
          </Link>
        )}
      </nav>
    </section>
  );
}
