export default function Home() {
  const stackChecks = [
    { label: "Next.js (App Router) + TypeScript", ready: true },
    { label: "Tailwind CSS prêt pour le design éditorial", ready: true },
    { label: "Clients Supabase (navigateur & serveur)", ready: true },
    { label: "Clés .env.local à connecter au projet Supabase partagé", ready: false },
  ];

  return (
    <div className="flex min-h-full flex-1 flex-col bg-stone-50 text-stone-900">
      <header className="border-b border-stone-200 px-6 py-5 sm:px-12">
        <div className="mx-auto flex max-w-4xl items-baseline justify-between">
          <span className="font-serif text-2xl tracking-tight text-stone-950">
            eyebrow
          </span>
          <span className="font-mono text-xs uppercase tracking-widest text-stone-500">
            MVP · En construction
          </span>
        </div>
      </header>

      <main className="mx-auto flex w-full max-w-4xl flex-1 flex-col justify-between px-6 py-16 sm:px-12 sm:py-24">
        <section className="max-w-2xl space-y-6">
          <p className="font-mono text-xs uppercase tracking-[0.2em] text-stone-500">
            Salle des ventes · Curation &amp; Collectionneurs
          </p>
          <h1 className="font-serif text-4xl leading-tight tracking-tight text-stone-950 sm:text-5xl">
            Enchères curatoriales &amp; échanges d&apos;art entre collectionneurs.
          </h1>
          <p className="text-lg leading-relaxed text-stone-600">
            Le socle technique est en place. Prochaines étapes : définir le
            schéma de la base Supabase, maquetter les ventes thématiques et
            construire la première fiche d&apos;œuvre.
          </p>
        </section>

        <section className="mt-16 border-t border-stone-200 pt-10">
          <h2 className="font-mono text-xs uppercase tracking-[0.18em] text-stone-500">
            État du socle de départ
          </h2>
          <ul className="mt-4 grid gap-3 sm:grid-cols-2">
            {stackChecks.map((item) => (
              <li
                key={item.label}
                className="flex items-start gap-3 rounded-sm border border-stone-200 bg-white px-4 py-3 text-sm text-stone-800"
              >
                <span
                  aria-hidden="true"
                  className={
                    item.ready
                      ? "mt-0.5 inline-block h-2 w-2 shrink-0 rounded-full bg-emerald-600"
                      : "mt-0.5 inline-block h-2 w-2 shrink-0 rounded-full bg-amber-500"
                  }
                />
                <span>{item.label}</span>
              </li>
            ))}
          </ul>
        </section>
      </main>
    </div>
  );
}
