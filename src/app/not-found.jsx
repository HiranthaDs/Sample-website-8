import Link from "next/link";

import { Button } from "@/components/ui/button";

export default function NotFound() {
  return (
    <main
      id="main-content"
      className="grid min-h-svh place-items-center bg-[var(--paper)] p-6 text-center"
    >
      <div>
        <p className="font-display text-8xl font-black text-[var(--brand-strong)]">404</p>
        <h1 className="font-display mt-4 text-3xl font-black">That page is not available.</h1>
        <p className="mt-3 text-[var(--muted)]">It may be unpublished, moved, or never existed.</p>
        <Button asChild className="mt-7">
          <Link href="/">Return home</Link>
        </Button>
      </div>
    </main>
  );
}
