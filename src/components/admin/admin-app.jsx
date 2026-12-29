"use client";
import { createContext, useContext, useEffect, useRef, useState } from "react";
import { Download } from "lucide-react";
import { WorkspaceDialog } from "./workspace-dialog";

const InstallContext = createContext(null);
export function AdminAppProvider({ children }) {
  const prompt = useRef(null);
  const [installed, setInstalled] = useState(false);
  const [guide, setGuide] = useState("");
  const trigger = useRef(null);
  useEffect(() => {
    const mode = matchMedia("(display-mode: standalone)");
    const update = () => setInstalled(mode.matches || navigator.standalone === true);
    const ready = (event) => {
      event.preventDefault();
      prompt.current = event;
    };
    const complete = () => {
      prompt.current = null;
      setInstalled(true);
      setGuide("");
    };
    update();
    mode.addEventListener("change", update);
    window.addEventListener("beforeinstallprompt", ready);
    window.addEventListener("appinstalled", complete);
    if ("serviceWorker" in navigator && window.isSecureContext)
      navigator.serviceWorker
        .register("/workspace-sw.js", { scope: "/admin", updateViaCache: "none" })
        .catch(() => {});
    return () => {
      mode.removeEventListener("change", update);
      window.removeEventListener("beforeinstallprompt", ready);
      window.removeEventListener("appinstalled", complete);
    };
  }, []);
  async function install(button) {
    trigger.current = button;
    const event = prompt.current;
    if (event) {
      prompt.current = null;
      try {
        await event.prompt();
        await event.userChoice;
        return;
      } catch {
        /* Browser menu remains available. */
      }
    }
    const ios =
      /iPad|iPhone|iPod/.test(navigator.userAgent) ||
      (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
    setGuide(
      !window.isSecureContext
        ? "Open this workspace over HTTPS to install the app on this device."
        : ios
          ? "In Safari, open Share, choose Add to Home Screen, then tap Add. Enable Open as Web App if shown."
          : /Mac/.test(navigator.platform) && !/Chrome|Edg/.test(navigator.userAgent)
            ? "In Safari, choose File, then Add to Dock."
            : "Open the Chrome or Edge browser menu and choose Install app or Install page as app. On Android, this may appear under Add to Home screen.",
    );
  }
  function close() {
    setGuide("");
  }
  return (
    <InstallContext.Provider value={installed ? null : install}>
      {children}
      {guide && (
        <WorkspaceDialog
          returnFocus={trigger}
          title="Install Yellow Girl Workspace"
          onDismiss={close}
        >
          <p>{guide}</p>
          <div className="workspace-dialog-actions">
            <button onClick={close}>Done</button>
          </div>
        </WorkspaceDialog>
      )}
    </InstallContext.Provider>
  );
}
export function InstallAppButton() {
  const install = useContext(InstallContext);
  return (
    install && (
      <button
        className="studio-install"
        type="button"
        onClick={(event) => install(event.currentTarget)}
      >
        <Download size={18} aria-hidden="true" />
        Install app
      </button>
    )
  );
}
