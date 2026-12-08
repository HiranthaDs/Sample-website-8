import Link from "next/link";

import { cn } from "@/lib/utils";

export function Logo({ href = "/", compact = false, className }) {
  return (
    <Link
      href={href}
      className={cn(
        "inline-flex items-center gap-3 rounded-lg focus-visible:ring-2 focus-visible:ring-[var(--focus)] focus-visible:outline-none",
        className,
      )}
      aria-label="Yellow Girl home"
    >
      <span className="relative grid size-10 place-items-center rounded-full bg-[var(--brand)] text-[var(--ink)] shadow-[inset_0_0_0_1px_rgba(0,0,0,.08)]">
        <span className="font-display text-lg font-black">Y</span>
        <span className="absolute -right-0.5 -bottom-0.5 size-3 rounded-full bg-[var(--ink)]" />
      </span>
      {!compact && (
        <span className="leading-none">
          <span className="font-display block text-base font-black tracking-[0.16em]">
            YELLOW GIRL
          </span>
          <span className="mt-1 block text-[0.65rem] font-semibold tracking-[0.14em] text-[var(--muted)] uppercase">
            Sri Lanka · Thoughtfully made
          </span>
        </span>
      )}
    </Link>
  );
}
