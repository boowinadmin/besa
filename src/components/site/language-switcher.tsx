"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

import { LOCALES, type Locale } from "@/i18n/config";
import { cn } from "@/lib/utils";

/** Switches locale while staying on the same page. */
export function LanguageSwitcher({ current, label }: { current: Locale; label: string }) {
  const pathname = usePathname() ?? `/${current}`;
  const rest = pathname.replace(/^\/(sq|en)(?=\/|$)/, "");
  return (
    <div role="group" aria-label={label} className="flex shrink-0 rounded-md border p-0.5 text-xs font-medium">
      {LOCALES.map((locale) => (
        <Link
          key={locale}
          href={`/${locale}${rest}`}
          hrefLang={locale}
          onClick={() => (document.cookie = `NEXT_LOCALE=${locale}; path=/; max-age=31536000; samesite=lax`)}
          aria-current={locale === current ? "page" : undefined}
          className={cn(
            "rounded px-2 py-1 uppercase",
            locale === current ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground"
          )}
        >
          {locale}
        </Link>
      ))}
    </div>
  );
}
