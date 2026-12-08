import Link from "next/link";

interface SupabaseSetupCalloutProps {
  /** Sentence explaining what the missing Supabase connection prevents here. */
  message: string;
  /** Hide the link back to the catalogue where the host already offers one. */
  hideCatalogLink?: boolean;
}

/**
 * Amber callout shown wherever a feature needs the shared Supabase project
 * while its environment variables are not configured on this machine.
 */
export function SupabaseSetupCallout({
  message,
  hideCatalogLink = false,
}: SupabaseSetupCalloutProps) {
  return (
    <div className="space-y-4 border border-amber-300/80 bg-amber-50/70 p-6">
      <p className="text-sm leading-relaxed text-stone-700">
        <strong>Mode maquette éditoriale</strong> — {message}
      </p>
      <div className="flex flex-wrap items-center gap-4">
        <Link
          href="/setup"
          className="bg-stone-950 px-5 py-2.5 text-xs font-medium text-stone-50 transition-colors hover:bg-stone-800"
        >
          Voir le guide de connexion →
        </Link>
        {!hideCatalogLink && (
          <Link
            href="/"
            className="text-sm text-stone-600 underline underline-offset-4 hover:text-stone-950"
          >
            Retour au catalogue
          </Link>
        )}
      </div>
    </div>
  );
}

interface SupabaseRequiredNoticeProps {
  /** Short uppercase label displayed above the title. */
  kicker: string;
  title: string;
  description: string;
  /** Sentence passed to the amber callout. */
  message: string;
}

/**
 * Full-page notice rendered in place of a members-only page when Supabase is
 * not configured, so the page degrades gracefully instead of throwing.
 */
export function SupabaseRequiredNotice({
  kicker,
  title,
  description,
  message,
}: SupabaseRequiredNoticeProps) {
  return (
    <div className="mx-auto max-w-3xl space-y-8 px-6 py-12 sm:px-10 sm:py-16">
      <div className="space-y-3 border-b border-stone-200 pb-6">
        <p className="font-mono text-[11px] uppercase tracking-[0.2em] text-stone-500">
          {kicker}
        </p>
        <h1 className="font-serif text-4xl font-medium text-stone-950">
          {title}
        </h1>
        <p className="text-sm leading-relaxed text-stone-600">{description}</p>
      </div>

      <SupabaseSetupCallout message={message} />
    </div>
  );
}
