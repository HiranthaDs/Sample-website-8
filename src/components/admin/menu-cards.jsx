"use client";

import Link from "next/link";
import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { WorkspaceDialog } from "./workspace-dialog";
import { QuickPrice } from "@/features/editorial/quick-price";
import { removeDish } from "@/features/editorial/update-price";
import { Search } from "lucide-react";
import { ItemCardContent } from "./item-card-content";

export function MenuCards({ items, categories, canWrite, canOffer }) {
  const router = useRouter();
  const trigger = useRef(null);
  const [selected, setSelected] = useState(null);
  const [notice, setNotice] = useState("");
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("all");
  const knownCategories = new Set(categories.map((entry) => entry.id));
  const visible = items.filter(
    (item) =>
      (category === "all" || item.category_id === category) &&
      item.name.toLocaleLowerCase().includes(query.toLocaleLowerCase().trim()),
  );
  const groups = [
    ...categories.map((entry) => ({ id: entry.id, name: entry.name })),
    { id: null, name: "Uncategorised" },
  ].filter((group) =>
    visible.some(
      (item) => (knownCategories.has(item.category_id) ? item.category_id : null) === group.id,
    ),
  );

  return (
    <section aria-label="Menu items" className="studio-catalogue menu-card-browser">
      <label className="settings-search-input">
        <Search size={18} aria-hidden="true" />
        <input
          type="search"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Search menu items"
          aria-label="Search menu items"
        />
      </label>
      <div className="menu-category-slides" aria-label="Filter menu by category">
        {[{ id: "all", name: "All" }, ...categories].map((entry) => (
          <button
            key={entry.id}
            type="button"
            aria-pressed={category === entry.id}
            onClick={() => setCategory(entry.id)}
          >
            {entry.name}
          </button>
        ))}
      </div>
      {groups.map((group) => (
        <section key={group.id ?? "uncategorised"}>
          <h2>{group.name}</h2>
          <div className="studio-item-grid">
            {visible
              .filter(
                (item) =>
                  (knownCategories.has(item.category_id) ? item.category_id : null) === group.id,
              )
              .map((item) => (
                <button
                  type="button"
                  key={item.id}
                  className="studio-item-card"
                  onClick={(e) => {
                    trigger.current = e.currentTarget;
                    setSelected(item);
                    setNotice("");
                  }}
                >
                  <ItemCardContent item={item} />
                </button>
              ))}
          </div>
        </section>
      ))}
      {!visible.length && <p role="status">No menu items found.</p>}
      {selected && (
        <WorkspaceDialog
          title={selected.name}
          returnFocus={trigger}
          onDismiss={() => setSelected(null)}
        >
          <div className="dining-desk">
            <ItemCardContent item={selected} />
            {canWrite && <QuickPrice business="restaurant" item={selected} />}
            {canOffer && (
              <Link href={"/admin/restaurant/offers?new=1&target=" + selected.id}>Add offer</Link>
            )}
            <Link href={"/admin/restaurant/menu?edit=" + selected.id}>
              {canWrite ? "Edit details" : "View details"}
            </Link>
            {canWrite && (
              <button
                type="button"
                onClick={async () => {
                  if (!confirm("Remove this dish from the menu? Its order history will be kept."))
                    return;
                  try {
                    const result = await removeDish(selected.id, selected.revision);
                    if (result.error) setNotice(result.error);
                    else {
                      setSelected(null);
                      router.refresh();
                    }
                  } catch {
                    setNotice("Could not confirm removal. Refresh to check the menu.");
                  }
                }}
              >
                Delete from menu
              </button>
            )}
            <p role="status">{notice}</p>
          </div>
        </WorkspaceDialog>
      )}
    </section>
  );
}
