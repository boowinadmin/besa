import { BadgeCheck } from "lucide-react";
import Link from "next/link";

import { Money } from "@/components/deals/money";
import type { Locale } from "@/i18n/config";
import type { Dictionary } from "@/i18n/get-dictionary";
import type { DirectoryEntry } from "@/server/queries/providers";
import { Avatar } from "./avatar";

const compact = (n: number, lang: Locale) =>
  new Intl.NumberFormat(lang === "sq" ? "sq-AL" : "en-GB", { notation: "compact" }).format(n);

export function ProviderCard({ p, lang, t }: { p: DirectoryEntry; lang: Locale; t: Dictionary }) {
  const followers = p.socials.reduce((a, s) => a + (s.followers ?? 0), 0);
  return (
    <Link href={`/${lang}/creators/${p.slug}`} className="card-lift group flex flex-col gap-4 rounded-2xl border bg-card p-5">
      <div className="flex items-start gap-3">
        <Avatar name={p.display_name} />
        <div className="min-w-0 flex-1">
          <p className="flex items-center gap-1.5 font-bold group-hover:text-primary">
            <span className="truncate">{p.display_name}</span>
            {p.is_verified ? <BadgeCheck className="size-4 shrink-0 fill-gold text-white" aria-label={t.common.verified} /> : null}
          </p>
          <p className="text-sm text-muted-foreground">{t.categories[p.category]}{p.city ? ` · ${p.city}` : ""}</p>
        </div>
      </div>
      <p className="line-clamp-2 text-sm">{p.headline}</p>
      <div className="flex flex-wrap gap-1.5">
        {p.audience_tags.map((a) => (
          <span key={a} className="rounded-full bg-secondary px-2.5 py-0.5 text-xs font-semibold text-secondary-foreground">{t.audience[a]}</span>
        ))}
      </div>
      <div className="mt-auto flex items-end justify-between gap-3 border-t pt-4">
        <div className="min-w-0 flex-1">
          <p className="text-xs font-medium text-muted-foreground">
            {t.directory.reliability} {p.reliability_score}/100{followers ? ` · ${compact(followers, lang)} ${t.directory.followers}` : ""}
          </p>
          <div className="mt-1.5 h-1.5 w-full max-w-32 overflow-hidden rounded-full bg-muted">
            <div className="h-full rounded-full bg-gradient-to-r from-gold to-primary" style={{ width: `${p.reliability_score}%` }} />
          </div>
        </div>
        {p.from_price_cents !== null ? (
          <p className="shrink-0 text-right">
            <span className="block text-xs text-muted-foreground">{t.common.from}</span>
            <Money cents={p.from_price_cents} currency="EUR" lang={lang} className="text-lg font-extrabold" />
          </p>
        ) : null}
      </div>
    </Link>
  );
}
