"use client";
import { useEffect, useLayoutEffect, useRef } from "react";
import { usePathname, useRouter } from "next/navigation";

import { createCanopy } from "./canopy-motion";

export function FrondTransition() {
  const pathname = usePathname();
  const router = useRouter();
  const scene = useRef(null);
  const branches = useRef(null);
  const lastPath = useRef(pathname);
  const onCommit = useRef(null);

  useEffect(() => {
    const root = scene.current;
    const preference = window.matchMedia("(prefers-reduced-motion: reduce)");
    const canopy = createCanopy(branches.current);
    let destination = null;
    let waitingForPath = null;
    let holdUntil = 0;
    let timer;

    function clear() {
      window.clearTimeout(timer);
      canopy.stop();
      delete root.dataset.phase;
      destination = null;
      waitingForPath = null;
    }
    function release() {
      window.clearTimeout(timer);
      root.dataset.phase = "leaving";
    }
    function navigate() {
      if (!destination) return;
      const url = destination;
      destination = null;
      router.push(url.pathname + url.search + url.hash);
    }
    function cover(url) {
      clear();
      destination = url;
      waitingForPath = url?.pathname;
      if (url) router.prefetch(url.pathname + url.search);
      root.dataset.phase = "entering";
      canopy.start();
      // Navigate after both the fronds and their shaded backing have settled.
      timer = window.setTimeout(() => {
        root.dataset.phase = "covered";
        holdUntil = performance.now() + 330;
        timer = window.setTimeout(release, destination ? 4800 : 330);
        navigate();
      }, 1260);
    }
    function commit(path) {
      if (preference.matches) return;
      if (root.dataset.phase === "covered" && path === waitingForPath) {
        window.clearTimeout(timer);
        timer = window.setTimeout(release, Math.max(0, holdUntil - performance.now()));
      } else if (!root.dataset.phase || destination) {
        cover(null);
      }
    }
    function observe(event) {
      if (
        event.defaultPrevented ||
        event.button !== 0 ||
        event.metaKey ||
        event.ctrlKey ||
        event.shiftKey ||
        event.altKey ||
        preference.matches
      )
        return;
      const anchor = event.target.closest?.("a[href]");
      if (
        !anchor ||
        anchor.hasAttribute("download") ||
        (anchor.target && anchor.target !== "_self")
      )
        return;
      const url = new URL(anchor.href, location.href);
      if (
        url.origin !== location.origin ||
        !/^\/restaurant(?:\/|$)/.test(url.pathname) ||
        url.pathname === location.pathname
      )
        return;
      event.preventDefault();
      if (!root.dataset.phase) cover(url);
    }
    function changePreference() {
      navigate();
      clear();
    }
    function finish(event) {
      if (event.animationName === "canopy-release") clear();
    }
    root.addEventListener("animationend", finish);
    onCommit.current = commit;
    document.addEventListener("click", observe, true);
    preference.addEventListener("change", changePreference);
    window.addEventListener("pagehide", clear);
    return () => {
      clear();
      root.removeEventListener("animationend", finish);
      onCommit.current = null;
      document.removeEventListener("click", observe, true);
      preference.removeEventListener("change", changePreference);
      window.removeEventListener("pagehide", clear);
    };
  }, [router]);

  useLayoutEffect(() => {
    if (lastPath.current !== pathname) {
      lastPath.current = pathname;
      onCommit.current?.(pathname);
    }
  }, [pathname]);

  return (
    <div className="frond-transition" ref={scene} aria-hidden="true">
      <div className="frond-canopy">
        <div className="frond-ground" />
        <canvas ref={branches} className="frond-branches" />
      </div>
    </div>
  );
}
