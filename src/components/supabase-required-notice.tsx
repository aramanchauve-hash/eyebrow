import Link from "next/link";

interface SupabaseRequiredNoticeProps {
  /** Subject of the sentence, e.g. "La salle de curation". */
  feature: string;
  /** Label of the main link, which always leads to the setup guide. */
  actionLabel?: string;
}

/**
 * Notice shown in place of a feature that needs the shared Supabase project
 * while the site runs on the local demonstration catalogue.
 */
export function SupabaseRequiredNotice({
  feature,
  actionLabel = "Voir le guide de connexion →",
}: SupabaseRequiredNoticeProps) {
  return (
    <section className="space-y-4 border border-amber-300/80 bg-amber-50/70 p-6">
      <p className="text-sm leading-relaxed text-stone-700">
        <strong>Mode maquette éditoriale</strong> — {feature} nécessite le
        projet Supabase partagé, qui n&apos;est pas encore relié à ce poste.
      </p>
      <div className="flex flex-wrap items-center gap-4">
        <Link
          href="/setup"
          className="bg-stone-950 px-6 py-3 text-sm font-medium text-stone-50 transition-colors hover:bg-stone-800"
        >
          {actionLabel}
        </Link>
        <Link
          href="/"
          className="text-sm text-stone-600 underline underline-offset-4 hover:text-stone-950"
        >
          Retour au catalogue
        </Link>
      </div>
    </section>
  );
}

interface SupabaseRequiredPageProps {
  eyebrow: string;
  title: string;
  description: string;
  feature: string;
}

/**
 * Whole-page variant for routes that have nothing else to show without Supabase.
 */
export function SupabaseRequiredPage({
  eyebrow,
  title,
  description,
  feature,
}: SupabaseRequiredPageProps) {
  return (
    <div className="mx-auto max-w-3xl space-y-8 px-6 py-12 sm:px-10 sm:py-16">
      <div className="space-y-3 border-b border-stone-200 pb-6">
        <p className="font-mono text-[11px] uppercase tracking-[0.2em] text-stone-500">
          {eyebrow}
        </p>
        <h1 className="font-serif text-4xl font-medium text-stone-950">
          {title}
        </h1>
        <p className="text-sm leading-relaxed text-stone-600">{description}</p>
      </div>

      <SupabaseRequiredNotice feature={feature} />
    </div>
  );
}
