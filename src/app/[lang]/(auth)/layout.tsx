/** Sign-in and sign-up float on the brand gradient. */
export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <section className="auth-band bleed hero-ground -mt-8 -mb-16 flex min-h-[calc(100vh-4rem)] items-center py-12 md:-mt-12 md:-mb-20">
      <div className="w-full [&>[data-slot=card]]:shadow-2xl">{children}</div>
    </section>
  );
}
