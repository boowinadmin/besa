import { z } from "zod";

import { PageHero } from "@/components/site/page-hero";
import { ProviderCard } from "@/components/directory/provider-card";
import { Button } from "@/components/ui/button";
import { Field, Input, Select } from "@/components/ui/input";
import { pageContext } from "@/i18n/page";
import { listProviders } from "@/server/queries/providers";

const filtersSchema = z.object({
  category: z.enum(["influencer", "ugc_video", "design", "web_dev", "photography"]).optional().catch(undefined),
  audience: z.enum(["AL", "XK", "DIASPORA"]).optional().catch(undefined),
  q: z.string().trim().max(60).optional().catch(undefined),
  max: z.coerce.number().int().positive().max(1_000_000).optional().catch(undefined),
  verified: z.literal("1").optional().catch(undefined),
});

export default async function DirectoryPage({ params, searchParams }: PageProps<"/[lang]/creators">) {
  const { lang, t } = await pageContext(params);
  const f = filtersSchema.parse(await searchParams);
  const providers = await listProviders({
    category: f.category, audience: f.audience, q: f.q || undefined,
    maxPriceCents: f.max ? f.max * 100 : undefined, verifiedOnly: f.verified === "1",
  }).catch(() => []);
  const d = t.directory;

  return (
    <>
      <PageHero title={d.title} subtitle={d.subtitle} tall />
      <form className="relative z-10 -mt-24 grid gap-3 rounded-2xl border bg-card p-5 shadow-xl sm:grid-cols-2 lg:grid-cols-[2fr_1fr_1fr_1fr_auto_auto] lg:items-end">
        <Field label={d.search}><Input name="q" defaultValue={f.q} placeholder={d.searchPlaceholder} /></Field>
        <Field label={d.category}>
          <Select name="category" defaultValue={f.category ?? ""}>
            <option value="">{d.any}</option>
            {Object.entries(t.categories).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </Select>
        </Field>
        <Field label={d.audience}>
          <Select name="audience" defaultValue={f.audience ?? ""}>
            <option value="">{d.any}</option>
            {Object.entries(t.audience).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </Select>
        </Field>
        <Field label={d.maxPrice}><Input name="max" type="number" min={1} defaultValue={f.max} /></Field>
        <label className="flex h-11 items-center gap-2 text-sm font-semibold">
          <input type="checkbox" name="verified" value="1" defaultChecked={f.verified === "1"} className="size-4 accent-[var(--primary)]" />
          {d.verifiedOnly}
        </label>
        <Button type="submit" className="h-11">{d.apply}</Button>
      </form>
      <p className="text-sm font-semibold text-muted-foreground">{providers.length} {d.results}</p>
      {providers.length ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {providers.map((p) => <ProviderCard key={p.user_id} p={p} lang={lang} t={t} />)}
        </div>
      ) : (
        <p className="rounded-2xl border border-dashed bg-card p-10 text-center text-muted-foreground">{d.empty}</p>
      )}
    </>
  );
}
