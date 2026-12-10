import { notFound } from "next/navigation";
import { z } from "zod";

import { DealWizard } from "@/components/deals/deal-wizard";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { formMessages } from "@/i18n/form-messages";
import { pageContext } from "@/i18n/page";
import { minorToDecimalString } from "@/lib/money/minor-units";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { requireRole } from "@/server/auth";
import { displayNames } from "@/server/queries/providers";
import type { PackageRow } from "@/server/types";

const qSchema = z.object({ provider: z.uuid(), package: z.uuid().optional().catch(undefined) });

export default async function NewDealPage({ params, searchParams }: PageProps<"/[lang]/deals/new">) {
  const { lang, t } = await pageContext(params);
  await requireRole(lang, "buyer");
  const q = qSchema.safeParse(await searchParams);
  if (!q.success) notFound();
  const supabase = await createSupabaseServerClient();
  const [names, pkg] = await Promise.all([
    displayNames([q.data.provider]),
    q.data.package
      ? supabase.from("service_packages").select("*").eq("id", q.data.package).eq("provider_id", q.data.provider).maybeSingle<PackageRow>()
      : Promise.resolve({ data: null }),
  ]);
  const name = names.get(q.data.provider);
  if (!name) notFound();
  const p = pkg.data;

  return (
    <Card className="mx-auto w-full max-w-3xl">
      <CardHeader><CardTitle className="text-xl">{t.wizard.title} {name}</CardTitle></CardHeader>
      <CardContent>
        <DealWizard
          lang={lang}
          t={{ wizard: t.wizard, platforms: t.platforms, formats: t.formats, link: t.link }}
          messages={formMessages(t)}
          providerId={q.data.provider}
          packageId={p?.id}
          defaults={{
            title: p?.title ?? "",
            summary: p ? p.deliverables.join("\n") : "",
            amount: p ? minorToDecimalString(p.price_cents) : "",
            revisionCap: p?.revision_cap ?? 1,
          }}
        />
      </CardContent>
    </Card>
  );
}
