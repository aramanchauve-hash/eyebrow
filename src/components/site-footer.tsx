import Link from "next/link";

export function SiteFooter() {
  return (
    <footer className="border-t border-stone-200 bg-stone-100/70">
      <div className="mx-auto flex max-w-6xl flex-col justify-between gap-6 px-6 py-10 text-xs text-stone-600 sm:flex-row sm:items-center sm:px-10">
        <div className="space-y-1">
          <p className="font-serif text-lg text-stone-900">eyebrow</p>
          <p>
            Enchères curatoriales entre collectionneurs · Curation, provenance
            &amp; transmission.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-5 font-mono text-[11px] uppercase tracking-wider text-stone-500">
          <Link href="/sales/de-barbizon-a-bucarest" className="hover:text-stone-900">
            Vente N° 01
          </Link>
          <Link href="/sales/symbolisme-europe-centrale" className="hover:text-stone-900">
            Vente N° 02
          </Link>
          <Link href="/setup" className="hover:text-stone-900">
            Socle Supabase
          </Link>
        </div>
      </div>
    </footer>
  );
}
