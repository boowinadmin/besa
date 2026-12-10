import Link from "next/link";

import type { Locale } from "@/i18n/config";
import type { Dictionary } from "@/i18n/get-dictionary";
import { Logo } from "./logo";

export function SiteFooter({ lang, t }: { lang: Locale; t: Dictionary }) {
  const f = t.footer;
  const cols = [
    { title: f.explore, links: [[t.nav.directory, `/${lang}/creators`], [t.nav.newLink, `/${lang}/escrow-link/new`]] },
    { title: f.account, links: [[t.nav.signIn, `/${lang}/login`], [t.nav.signUp, `/${lang}/signup`], [t.nav.dashboard, `/${lang}/dashboard`]] },
  ];
  return (
    <footer className="bg-plum text-white/80">
      <div className="mx-auto grid w-full max-w-6xl gap-10 px-4 py-12 md:grid-cols-[1.4fr_1fr_1fr] md:px-6">
        <div className="flex flex-col gap-4">
          <Logo lang={lang} light />
          <p className="max-w-sm text-sm leading-relaxed">{f.tagline}</p>
          <p className="max-w-sm text-xs text-white/55">{f.secured}</p>
        </div>
        {cols.map((c) => (
          <nav key={c.title} className="flex flex-col gap-3" aria-label={c.title}>
            <h2 className="text-sm font-bold text-white">{c.title}</h2>
            {c.links.map(([label, href]) => (
              <Link key={href} href={href!} className="w-fit text-sm hover:text-white">{label}</Link>
            ))}
          </nav>
        ))}
      </div>
      <div className="border-t border-white/10">
        <p className="mx-auto w-full max-w-6xl px-4 py-5 text-xs text-white/50 md:px-6">© 2026 BesaEscrow. {f.rights}</p>
      </div>
    </footer>
  );
}
