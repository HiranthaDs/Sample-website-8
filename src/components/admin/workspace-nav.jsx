"use client";
import { useRef, useState } from "react";
import Link from "next/link";
import { SlidersHorizontal } from "lucide-react";
import { WorkspaceDialog } from "./workspace-dialog";
import { SettingsRow } from "./settings-row";

export function WorkspaceNav({ workspace, businessCode, section }) {
  const [open, setOpen] = useState(false);
  const trigger = useRef(null);
  const base = "/admin/" + businessCode;
  return (
    <nav aria-label={workspace.name + " workspace"} className="workspace-sections">
      <div className="workspace-section-slides">
        {[{ slug: "", label: "Overview" }, ...workspace.modules].map((row) => (
          <Link
            key={row.slug}
            href={row.slug ? base + "/" + row.slug : base}
            aria-current={row.slug === section ? "page" : undefined}
          >
            {row.label}
          </Link>
        ))}
      </div>
      <button
        className="settings-section-button"
        ref={trigger}
        onClick={() => setOpen(true)}
        type="button"
        aria-haspopup="dialog"
      >
        <SlidersHorizontal size={17} />
        Workspace sections
      </button>
      {open && (
        <WorkspaceDialog
          title={workspace.name + " sections"}
          returnFocus={trigger}
          onDismiss={() => setOpen(false)}
        >
          <div className="settings-search-results settings-list">
            {[{ slug: "", label: "Overview" }, ...workspace.modules].map((row) => (
              <SettingsRow
                key={row.slug}
                label={row.label}
                icon={row.slug || businessCode}
                href={row.slug ? base + "/" + row.slug : base}
                current={row.slug === section}
                onClick={() => setOpen(false)}
              />
            ))}
          </div>
          <div className="workspace-dialog-actions">
            <button onClick={() => setOpen(false)}>Close</button>
          </div>
        </WorkspaceDialog>
      )}
    </nav>
  );
}
