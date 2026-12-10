import { cn } from "@/lib/utils";

const GRADS = [
  "from-rose-500 to-red-700",
  "from-fuchsia-500 to-purple-700",
  "from-amber-400 to-orange-600",
  "from-sky-500 to-indigo-700",
  "from-emerald-500 to-teal-700",
];

/** Initials on a gradient picked from the name, so each creator keeps one colour. */
export function Avatar({ name, className }: { name: string; className?: string }) {
  const initials = name.split(/\s+/).map((w) => w[0]).filter(Boolean).slice(0, 2).join("").toUpperCase();
  let h = 0;
  for (const c of name) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return (
    <span className={cn("flex size-12 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br font-extrabold text-white shadow-md", GRADS[h % GRADS.length], className)} aria-hidden="true">
      {initials}
    </span>
  );
}
