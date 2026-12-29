import { SettingsRow } from "./settings-row";
import { businessThemes } from "@/components/public/business-config";

export function StudioOverview({ summaries }) {
  return (
    <div className="settings-home">
      <header className="settings-page-heading">
        <h1>Overview</h1>
      </header>
      <section aria-label="Business workspaces">
        <h2 className="settings-group-title">Business workspaces</h2>
        <div className="settings-list">
          {summaries.map((b) => (
            <SettingsRow
              key={b.id}
              icon={b.code}
              href={"/admin/" + b.code}
              label={businessThemes[b.code]?.name ?? b.name}
              description={
                b.inquiries +
                " open requests · " +
                b.active +
                (b.code === "villa" ? " active stays" : " active orders") +
                " · " +
                b.customers +
                " customers"
              }
            />
          ))}
        </div>
      </section>
    </div>
  );
}
