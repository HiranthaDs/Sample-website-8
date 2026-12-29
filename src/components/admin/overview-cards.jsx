"use client";
import { Search } from "lucide-react";
import { SettingsRow } from "./settings-row";
import { useRef, useState } from "react";
import { ItemCardContent } from "./item-card-content";
import { WorkspaceDialog } from "./workspace-dialog";

const titles = {
  restaurant: "Food Hut menu",
  villa: "Villa rooms",
  cosmetics: "Cosmetics products",
};
export function OverviewCards({ business, section, items, canEdit, canOffer }) {
  const [query, setQuery] = useState("");
  const visible = items.filter((item) =>
    item.name.toLowerCase().includes(query.trim().toLowerCase()),
  );
  const [selected, setSelected] = useState(null);
  const trigger = useRef(null);
  const base = "/admin/" + business;
  return (
    <section className="studio-catalogue">
      <header className="settings-catalogue-heading">
        <h2>
          {titles[business]} <span>{items.length}</span>
        </h2>
        {items.length > 1 && (
          <label className="settings-search-input">
            <Search size={18} />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              aria-label={"Search " + titles[business]}
              placeholder="Find by name"
            />
          </label>
        )}
      </header>
      {items.length ? (
        <div className="studio-item-grid">
          {visible.map((item) => (
            <button
              className="studio-item-card"
              type="button"
              key={item.id}
              onClick={(event) => {
                trigger.current = event.currentTarget;
                setSelected(item);
              }}
            >
              <ItemCardContent item={item} />
            </button>
          ))}
        </div>
      ) : (
        <p>No catalogue records yet.</p>
      )}
      {items.length > 0 && !visible.length && <p role="status">No items match this name.</p>}
      {selected && (
        <WorkspaceDialog
          returnFocus={trigger}
          title={selected.name}
          onDismiss={() => {
            setSelected(null);
          }}
        >
          <div className="settings-sheet-summary">
            <ItemCardContent item={selected} />
          </div>
          <div className="settings-list">
            <SettingsRow
              icon={section}
              href={base + "/" + section + "?edit=" + selected.id}
              label={canEdit ? "Edit details" : "View details"}
            />
            {canOffer && (
              <SettingsRow
                icon="offers"
                href={base + "/offers?new=1&target=" + selected.id}
                label="Add offer"
              />
            )}
          </div>
          <div className="workspace-dialog-actions">
            <button
              type="button"
              onClick={() => {
                setSelected(null);
              }}
            >
              Close
            </button>
          </div>
        </WorkspaceDialog>
      )}
    </section>
  );
}
