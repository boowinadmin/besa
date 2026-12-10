import type { ReactNode } from "react";

/** Coloured title band for top-level pages. Children (e.g. actions) sit on the right. */
export function PageHero({ eyebrow, title, subtitle, children, tall = false }: {
  eyebrow?: string; title: string; subtitle?: string; children?: ReactNode; tall?: boolean;
}) {
  return (
    <section className={`bleed hero-ground -mt-8 text-white md:-mt-12 ${tall ? "pb-24 pt-12" : "py-10 md:py-12"}`}>
      <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
        <div className="min-w-0">
          {eyebrow ? <p className="text-sm font-semibold text-gold">{eyebrow}</p> : null}
          <h1 className="text-3xl font-extrabold md:text-5xl">{title}</h1>
          {subtitle ? <p className="mt-2 max-w-2xl text-white/80 md:text-lg">{subtitle}</p> : null}
        </div>
        {children ? <div className="flex flex-wrap gap-2">{children}</div> : null}
      </div>
    </section>
  );
}
