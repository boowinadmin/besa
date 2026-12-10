import Link from "next/link";

import type { Locale } from "@/i18n/config";
import type { Dictionary } from "@/i18n/get-dictionary";

const TABS = ["overview", "payments", "verifications", "disputes", "payouts", "flags"] as const;
export type AdminTab = (typeof TABS)[number];

/** Horizontal tab bar; scrolls sideways on phones instead of wrapping. */
export function AdminTabs({ lang, t, active }: { lang: Locale; t: Dictionary; active: AdminTab }) {
  return (
    <nav className="-mx-4 overflow-x-auto px-4" aria-label={t.admin.title}>
      <ul className="flex min-w-max gap-1 border-b">
        {TABS.map((tab) => (
          <li key={tab}>
            <Link
              href={tab === "overview" ? `/${lang}/admin` : `/${lang}/admin/${tab}`}
              aria-current={tab === active ? "page" : undefined}
              className={`inline-block border-b-2 px-3 py-2 text-sm ${tab === active ? "border-primary font-semibold" : "border-transparent text-muted-foreground hover:text-foreground"}`}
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
      <h1 className="text-2xl font-bold md:text-3xl">{t.admin.title}</h1>
      <AdminTabs lang={lang} t={t} active={active} />
    </>
  );
}

export function Empty({ t }: { t: Dictionary }) {
  return <p className="rounded-xl border border-dashed p-10 text-center text-muted-foreground">{t.common.none}</p>;
}
