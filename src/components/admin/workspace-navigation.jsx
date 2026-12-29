"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Search, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { WorkspaceDialog } from "./workspace-dialog";
import { SettingsRow } from "./settings-row";

export function AdminNavLink({ href, children, ...props }) {
  const path = usePathname();
  return (
    <Link href={href} {...props} aria-current={path === href ? "page" : undefined}>
      {children}
    </Link>
  );
}

export function WorkspaceFinder({ groups }) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const trigger = useRef(null);
  const search = useRef(null);
  useEffect(() => {
    function shortcut(event) {
      if (
        (event.ctrlKey || event.metaKey) &&
        event.key.toLowerCase() === "k" &&
        !document.querySelector('[role="dialog"]')
      ) {
        event.preventDefault();
        setOpen(true);
      }
    }
    window.addEventListener("keydown", shortcut);
    return () => window.removeEventListener("keydown", shortcut);
  }, []);
  function close() {
    setOpen(false);
    setQuery("");
  }
  const words = query.toLowerCase().trim().split(/\s+/).filter(Boolean);
  const results = groups
    .map((group) => ({
      ...group,
      entries: group.entries.filter((entry) =>
        words.every((word) =>
          (group.label + " " + entry.label + " " + entry.href + " " + (entry.keywords ?? ""))
            .toLowerCase()
            .includes(word),
        ),
      ),
    }))
    .filter((group) => group.entries.length);
  return (
    <>
      <button
        ref={trigger}
        className="settings-find"
        type="button"
        onClick={() => setOpen(true)}
        aria-haspopup="dialog"
        aria-keyshortcuts="Control+k Meta+k"
      >
        <Search size={19} />
        Find in workspace<kbd aria-hidden="true">Ctrl K</kbd>
      </button>
      {open && (
        <WorkspaceDialog
          title="Find in workspace"
          returnFocus={trigger}
          onDismiss={close}
          initialFocus={search}
        >
          <label className="settings-search-input">
            <Search size={19} />
            <input
              ref={search}
              type="search"
              aria-label="Search destinations"
              placeholder="Search items, rooms, offers…"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </label>
          <div className="settings-search-results">
            {results.map((group) => (
              <section key={group.label}>
                <h3>{group.label}</h3>
                <div className="settings-list">
                  {group.entries.map((entry) => (
                    <SettingsRow key={entry.href} {...entry} onClick={close} />
                  ))}
                </div>
              </section>
            ))}
            {!results.length && <p role="status">No destinations match your search.</p>}
          </div>
          <button
            className="settings-dismiss"
            type="button"
            onClick={close}
            aria-label="Close search"
          >
            <X size={19} />
          </button>
        </WorkspaceDialog>
      )}
    </>
  );
}
