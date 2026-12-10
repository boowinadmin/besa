import { BadgeCheck } from "lucide-react";
import Link from "next/link";

import { Money } from "@/components/deals/money";
import { Badge } from "@/components/ui/badge";
import type { Locale } from "@/i18n/config";
import type { Dictionary } from "@/i18n/get-dictionary";
import type { DirectoryEntry } from "@/server/queries/providers";

const compact = (n: number, lang: Locale) =>
  new Intl.NumberFormat(lang === "sq" ? "sq-AL" : "en-GB", { notation: "compact" }).format(n);

export function ProviderCard({ p, lang, t }: { p: DirectoryEntry; lang: Locale; t: Dictionary }) {
  const followers = p.socials.reduce((a, s) => a + (s.followers ?? 0), 0);
  return (
    <Link href={`/${lang}/creators/${p.slug}`} className="flex flex-col gap-3 rounded-xl border p-5 transition-colors hover:border-primary/50 hover:bg-accent/40">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="flex items-center gap-1.5 truncate font-semibold">
            {p.display_name}
            {p.is_verified ? <BadgeCheck className="size-4 shrink-0 text-primary" aria-label={t.common.verified} /> : null}
          </p>
          <p className="text-sm text-muted-foreground">{t.categories[p.category]}{p.city ? ` · ${p.city}` : ""}</p>
        </div>
        {p.from_price_cents !== null ? (
          <p className="shrink-0 text-right text-sm">
            <span className="block text-xs text-muted-foreground">{t.common.from}</span>
            <Money cents={p.from_price_cents} currency="EUR" lang={lang} className="font-semibold" />
          </p>
        ) : null}
      </div>
      <p className="line-clamp-2 text-sm">{p.headline}</p>
      <div className="mt-auto flex flex-wrap gap-1.5">
        {p.audience_tags.map((a) => <Badge key={a} variant="outline">{t.audience[a]}</Badge>)}
      </div>
      <p className="text-xs text-muted-foreground">
        {t.directory.reliability} {p.reliability_score}/100
        {followers ? ` · ${compact(followers, lang)} ${t.directory.followers}` : ""}
      </p>
    </Link>
  );
}
