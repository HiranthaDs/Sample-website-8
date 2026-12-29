"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { WorkspaceDialog } from "@/components/admin/workspace-dialog";
export function OfferDialog({ baseHref, title, children }) {
  const router = useRouter();
  return (
    <WorkspaceDialog title={title} onDismiss={() => router.push(baseHref)}>
      <div className="offer-sheet">{children}</div>
      <Link className="settings-section-button" href={baseHref}>
        Back to list
      </Link>
    </WorkspaceDialog>
  );
}
