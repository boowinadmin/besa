import Link from "next/link";

import type { Locale } from "@/i18n/config";
import { cn } from "@/lib/utils";

/** Shield mark with a check: the promise ("besa") that the money is safe. */
export function Logo({ lang, light = false, className }: { lang: Locale; light?: boolean; className?: string }) {
  return (
    <Link href={`/${lang}`} className={cn("flex shrink-0 items-center gap-2.5 text-lg font-extrabold tracking-tight", className)}>
      <svg viewBox="0 0 32 32" className="size-8" aria-hidden="true">
        <defs>
          <linearGradient id="besa-mark" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="oklch(0.62 0.22 25)" />
            <stop offset="1" stopColor="oklch(0.42 0.18 355)" />
          </linearGradient>
        </defs>
        <path d="M16 2 4 6.5v8.2C4 22.3 9.1 28 16 30c6.9-2 12-7.7 12-15.3V6.5Z" fill="url(#besa-mark)" />
        <path d="m10.5 16.2 3.8 3.8 7.4-8" fill="none" stroke="white" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
      <span className={light ? "text-white" : "text-foreground"}>
        Besa<span className={light ? "text-gold" : "text-primary"}>Escrow</span>
      </span>
    </Link>
  );
}
