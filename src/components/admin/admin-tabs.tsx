import Link from "next/link";

import { PageHero } from "@/components/site/page-hero";
import type { Locale } from "@/i18n/config";
import type { Dictionary } from "@/i18n/get-dictionary";

const TABS = ["overview", "payments", "verifications", "disputes", "payouts", "flags"] as const;
export type AdminTab = (typeof TABS)[number];

/** Horizontal tab bar; scrolls sideways on phones instead of wrapping. */
export function AdminTabs({ lang, t, active }: { lang: Locale; t: Dictionary; active: AdminTab }) {
  return (
    <nav className="-mx-4 overflow-x-auto px-4 pb-1" aria-label={t.admin.title}>
      <ul className="flex min-w-max gap-1 rounded-full bg-white/10 p-1 backdrop-blur">
        {TABS.map((tab) => (
          <li key={tab}>
            <Link
              href={tab === "overview" ? `/${lang}/admin` : `/${lang}/admin/${tab}`}
              aria-current={tab === active ? "page" : undefined}
              className={`inline-block rounded-full px-4 py-2 text-sm font-semibold transition-colors ${tab === active ? "bg-white text-plum shadow" : "text-white/80 hover:bg-white/10 hover:text-white"}`}
            >
              {t.admin.tabs[tab]}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}

export function AdminHeader({ lang, t, active }: { lang: Locale; t: Dictionary; active: AdminTab }) {
  return (
    <>
      <PageHero title={t.admin.title} tall />
      <div className="relative z-10 -mt-20"><AdminTabs lang={lang} t={t} active={active} /></div>
    </>
  );
}

export function Empty({ t }: { t: Dictionary }) {
  return <p className="rounded-2xl border border-dashed bg-card p-10 text-center text-muted-foreground">{t.common.none}</p>;
}
