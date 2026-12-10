import "server-only";

import { notFound } from "next/navigation";

import { isLocale, type Locale } from "./config";
import { getDictionary, type Dictionary } from "./get-dictionary";

/** Resolves `params.lang` and its dictionary, 404 on an unknown locale. */
export async function pageContext(params: Promise<{ lang: string }>): Promise<{ lang: Locale; t: Dictionary }> {
  const { lang } = await params;
  if (!isLocale(lang)) notFound();
  return { lang, t: await getDictionary(lang) };
}
