import Link from "next/link";

import { Button } from "@/components/ui/button";
import type { Locale } from "@/i18n/config";
import type { Dictionary } from "@/i18n/get-dictionary";
import { LanguageSwitcher } from "./language-switcher";

export function SiteHeader({ lang, dict }: { lang: Locale; dict: Dictionary }) {
  return (
    <header className="border-b">
      <div className="mx-auto flex h-14 w-full max-w-6xl items-center justify-between gap-4 px-4 md:px-6">
        <Link href={`/${lang}`} className="text-lg font-semibold tracking-tight">
          Besa<span className="text-primary">Escrow</span>
        </Link>
        <nav className="flex items-center gap-2">
          <LanguageSwitcher current={lang} label={dict.nav.language} />
          <Button variant="outline" size="sm" disabled>
            {dict.nav.signIn}
          </Button>
        </nav>
      </div>
    </header>
  );
}
