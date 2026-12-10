import Link from "next/link";

import { cn } from "@/lib/utils";
import { LOCALES, type Locale } from "@/i18n/config";

export function LanguageSwitcher({ current, label }: { current: Locale; label: string }) {
  return (
    <div role="group" aria-label={label} className="flex rounded-md border p-0.5 text-xs font-medium">
      {LOCALES.map((locale) => (
        <Link
          key={locale}
          href={`/${locale}`}
          hrefLang={locale}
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
