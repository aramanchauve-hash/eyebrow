import Link from "next/link";
import { HeaderAuthNav } from "@/components/header-auth-nav";
import { getSupabaseConfigStatus } from "@/lib/supabase/config";

export function SiteHeader() {
  const { configured } = getSupabaseConfigStatus();

  return (
    <header className="border-b border-stone-200/90 bg-[#faf8f4]/95 backdrop-blur-sm">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-6 py-4 sm:px-10">
        <div className="flex items-baseline gap-6">
          <Link
            href="/"
            className="font-serif text-3xl font-medium tracking-tight text-stone-950 transition-opacity hover:opacity-75"
          >
            eyebrow
          </Link>
          <span className="hidden font-mono text-[11px] uppercase tracking-[0.22em] text-stone-500 md:inline">
            Enchères curatoriales
          </span>
        </div>

        <nav
          aria-label="Navigation principale"
          className="flex flex-wrap items-center gap-4 text-sm text-stone-700 sm:gap-6"
        >
          <Link
            href="/#ventes"
            className="transition-colors hover:text-stone-950"
          >
            Ventes thématiques
          </Link>
          <Link
            href="/#lots"
            className="transition-colors hover:text-stone-950"
          >
            Lots au catalogue
          </Link>
          <Link
            href="/sell"
            className="transition-colors hover:text-stone-950"
          >
            Proposer une œuvre
          </Link>
          <Link
            href="/#personal-shopper"
            className="hidden transition-colors hover:text-stone-950 lg:inline"
          >
            Chasseur d&apos;œuvres
          </Link>
          <Link
            href="/setup"
            className="hidden items-center gap-2 rounded-full border border-stone-300 bg-white px-3 py-1 font-mono text-[11px] tracking-wide text-stone-700 transition-colors hover:border-stone-500 hover:text-stone-950 sm:inline-flex"
          >
            <span
              aria-hidden="true"
              className={
                configured
                  ? "h-1.5 w-1.5 rounded-full bg-emerald-600"
                  : "h-1.5 w-1.5 rounded-full bg-amber-500"
              }
            />
            {configured ? "Supabase connecté" : "Configurer Supabase"}
          </Link>
          <HeaderAuthNav supabaseConfigured={configured} />
        </nav>
      </div>
    </header>
  );
}
