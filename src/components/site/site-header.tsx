import { Menu } from "lucide-react";
import Link from "next/link";

import { Button } from "@/components/ui/button";
import type { Locale } from "@/i18n/config";
import type { Dictionary } from "@/i18n/get-dictionary";
import { signOutAction } from "@/server/actions/auth";
import { getSessionUser } from "@/server/auth";
import { LanguageSwitcher } from "./language-switcher";
import { Logo } from "./logo";

export async function SiteHeader({ lang, t }: { lang: Locale; t: Dictionary }) {
  const user = await getSessionUser().catch(() => null);
  const role = user?.profile?.role;
  const links = [
    { href: `/${lang}/creators`, label: t.nav.directory, show: true },
    { href: `/${lang}/dashboard`, label: t.nav.dashboard, show: !!user },
    { href: `/${lang}/escrow-link/new`, label: t.nav.newLink, show: role === "provider" },
    { href: `/${lang}/onboarding/${role ?? ""}`, label: t.nav.profile, show: !!role },
    { href: `/${lang}/admin`, label: t.nav.admin, show: !!user?.isAdmin },
  ].filter((l) => l.show);

  const auth = user ? (
    <form action={signOutAction}>
      <input type="hidden" name="lang" value={lang} />
      <Button variant="outline" size="sm" type="submit">{t.nav.signOut}</Button>
    </form>
  ) : (
    <Button size="sm" asChild>
      <Link href={`/${lang}/login`}>{t.nav.signIn}</Link>
    </Button>
  );

  return (
    <header className="sticky top-0 z-30 border-b border-border/70 bg-card/85 backdrop-blur-md">
      <div className="mx-auto flex h-14 w-full max-w-6xl items-center justify-between gap-3 px-4 md:h-16 md:px-6">
        <Logo lang={lang} />
        <nav className="hidden items-center gap-1 md:flex">
          {links.map((l) => (
            <Link key={l.href} href={l.href} className="rounded-full px-3.5 py-2 text-sm font-semibold text-foreground/80 transition-colors hover:bg-accent hover:text-foreground">
              {l.label}
            </Link>
          ))}
        </nav>
        <div className="flex items-center gap-2">
          <LanguageSwitcher current={lang} label={t.nav.language} />
          <div className="hidden md:block">{auth}</div>
          <details className="relative md:hidden">
            <summary className="flex size-10 cursor-pointer list-none items-center justify-center rounded-full border bg-card" aria-label={t.nav.menu}>
              <Menu className="size-4" />
            </summary>
            <div className="absolute right-0 mt-2 flex w-60 flex-col gap-1 rounded-2xl border bg-popover p-2 shadow-xl">
              {links.map((l) => (
                <Link key={l.href} href={l.href} className="rounded-xl px-3 py-2.5 text-sm font-semibold hover:bg-accent">{l.label}</Link>
              ))}
              <div className="border-t pt-2">{auth}</div>
            </div>
          </details>
        </div>
      </div>
    </header>
  );
}
