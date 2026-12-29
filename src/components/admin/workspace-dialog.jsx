"use client";
import { useRef } from "react";
import { Check } from "lucide-react";
import * as Dialog from "@radix-ui/react-dialog";

export function WorkspaceDialog({
  title,
  onDismiss,
  children,
  success = false,
  returnFocus,
  initialFocus,
}) {
  const panel = useRef(null);
  const drag = useRef(null);
  const skipClick = useRef(false);
  function release(event) {
    if (!drag.current || drag.current.id !== event.pointerId) return;
    const distance = event.clientY - drag.current.y;
    const elapsed = Math.max(1, event.timeStamp - drag.current.time);
    skipClick.current = Math.abs(distance) > 6;
    drag.current = null;
    panel.current.style.removeProperty("--sheet-offset");
    if (
      event.type === "pointerup" &&
      (distance > 85 || (distance > 28 && distance / elapsed > 0.55))
    )
      onDismiss();
  }
  return (
    <Dialog.Root
      open
      onOpenChange={(open) => {
        if (!open) onDismiss();
      }}
    >
      <Dialog.Portal>
        <Dialog.Overlay className="workspace-scrim" />
        <Dialog.Content
          className="workspace-dialog"
          ref={panel}
          aria-describedby={undefined}
          onOpenAutoFocus={(event) => {
            if (initialFocus?.current) {
              event.preventDefault();
              initialFocus.current.focus();
            }
          }}
          onCloseAutoFocus={(event) => {
            if (returnFocus?.current?.isConnected) {
              event.preventDefault();
              returnFocus.current.focus();
            }
          }}
        >
          <button
            type="button"
            className="sheet-handle"
            aria-label="Dismiss dialog"
            onPointerDown={(event) => {
              if (event.button !== 0 || !event.isPrimary) return;
              skipClick.current = false;
              drag.current = { id: event.pointerId, y: event.clientY, time: event.timeStamp };
              event.currentTarget.setPointerCapture(event.pointerId);
            }}
            onPointerMove={(event) => {
              if (drag.current?.id === event.pointerId)
                panel.current.style.setProperty(
                  "--sheet-offset",
                  Math.max(0, event.clientY - drag.current.y) + "px",
                );
            }}
            onPointerUp={release}
            onPointerCancel={release}
            onClick={() => {
              if (!skipClick.current) onDismiss();
              skipClick.current = false;
            }}
          >
            <span />
          </button>
          {success && (
            <span className="studio-success-mark" aria-hidden="true">
              <Check />
            </span>
          )}
          <Dialog.Title>{title}</Dialog.Title>
          {children}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

export function SaveFeedback({ message, title, onDismiss }) {
  if (!message) return null;
  if (message.type !== "success")
    return (
      <p role="alert" className="rounded-xl bg-red-50 p-4 text-sm text-red-900">
        {message.text}
      </p>
    );
  return (
    <WorkspaceDialog title={title} success onDismiss={onDismiss}>
      <p>{message.text}</p>
      <div className="workspace-dialog-actions">
        <button type="button" onClick={onDismiss}>
          Done
        </button>
      </div>
    </WorkspaceDialog>
  );
}
