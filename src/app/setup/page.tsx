import Link from "next/link";
import { Suspense } from "react";
import { getHomeData } from "@/lib/data/catalog";
import { getSupabaseConfigStatus } from "@/lib/supabase/config";

async function SetupStatusCard() {
  const { configured, projectHost } = getSupabaseConfigStatus();
  const { mode, artworks } = await getHomeData();
  const databaseLotCount = artworks.filter((lot) => !lot.editorialCode).length;

  return (
    <section className="border border-stone-200 bg-white p-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1">
          <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-stone-400">
            Live environment status
          </p>
          <p className="font-serif text-2xl text-stone-950">
            {configured && mode === "supabase"
              ? "Supabase connected — catalogue loaded"
              : configured
                ? "Keys detected — check connection and migrations"
                : "Supabase is not configured"}
          </p>
          {projectHost && (
            <p className="font-mono text-xs text-stone-500">
              Configured host: {projectHost}
            </p>
          )}
        </div>
        <span
          className={`rounded-full px-3 py-1 font-mono text-[11px] ${
            configured && mode === "supabase"
              ? "bg-emerald-50 text-emerald-900"
              : "bg-amber-50 text-amber-900"
          }`}
        >
          {mode === "supabase"
            ? `${databaseLotCount} individual lot${databaseLotCount !== 1 ? "s" : ""} loaded from PostgreSQL`
            : "Local preview mode is active"}
        </span>
      </div>
    </section>
  );
}

export default function SetupPage() {
  return (
    <div className="mx-auto max-w-4xl space-y-10 px-6 py-12 sm:px-10 sm:py-16">
      <div className="space-y-3 border-b border-stone-200 pb-8">
        <Link
          href="/"
          className="font-mono text-[11px] uppercase tracking-wider text-stone-500 hover:text-stone-950"
        >
          ← Back to home
        </Link>
        <h1 className="font-serif text-4xl font-medium text-stone-950">
          Connect to the shared Supabase project
        </h1>
        <p className="text-sm leading-relaxed text-stone-600 sm:text-base">
          Follow these steps with your collaborator to connect your shared
          Supabase organisation, create the PostgreSQL tables and enable
          database-backed bidding.
        </p>
      </div>

      <Suspense
        fallback={
          <div className="h-28 animate-pulse border border-stone-200 bg-white p-6" />
        }
      >
        <SetupStatusCard />
      </Suspense>

      <section className="space-y-4">
        <h2 className="font-mono text-[11px] uppercase tracking-[0.2em] text-stone-500">
          Four steps (complete once)
        </h2>

        <ol className="space-y-4">
          <li className="border border-stone-200 bg-white p-6">
            <p className="font-mono text-xs font-medium text-stone-900">
              1. Create a shared Supabase organisation
            </p>
            <p className="mt-2 text-sm leading-relaxed text-stone-600">
              On <strong>supabase.com</strong>, create an{" "}
              <em>Organization</em> on the free plan, invite your collaborator
              under <strong>Team</strong>, then create a project called{" "}
              <code>eyebrow-dev</code> in a European region such as Paris or
              Frankfurt.
            </p>
          </li>

          <li className="border border-stone-200 bg-white p-6">
            <p className="font-mono text-xs font-medium text-stone-900">
              2. Create the tables and initial data
            </p>
            <p className="mt-2 text-sm leading-relaxed text-stone-600">
              In the Supabase <strong>SQL Editor</strong>, apply any outstanding
              migrations from <code>supabase/migrations/</code> in numerical
              order. Keep the existing marketplace migrations 0008 to 0010:
              these provide public collections, buyout offers, ownership history
              and relisting. The auction additions start at 0011 and run through
              0018, adding reference entries, catalogue numbers, categories and
              English catalogue text. Apply migration 0018 before opening new
              auctions: it sets their fixed 168-hour bidding window while
              preserving the marketplace ownership and relisting flows.
              Migrations 0019 and 0020 assign catalogue numbers to the
              Scandinavian furniture requests and let curators manage their
              publication in the database. Migrations 0021 and 0022 add four
              fashion requests and enable the Clothing category for new lots.
              Migration 0023 adds six more clothing requests. Migration 0024
              enables Accessories and adds eight individual handbag requests.
            </p>
          </li>

          <li className="border border-stone-200 bg-white p-6">
            <p className="font-mono text-xs font-medium text-stone-900">
              3. Configure <code>.env.local</code> on both computers
            </p>
            <p className="mt-2 text-sm leading-relaxed text-stone-600">
              Under <strong>Project Settings → API</strong> in Supabase, copy
              the project URL and the public{" "}
              <code>anon / publishable</code> key. Copy <code>.env.example</code>{" "}
              to <code>.env.local</code> in the project root on your computer.
              Share these two values with your collaborator through encrypted
              messaging. Never commit <code>.env.local</code>. For a hosted
              deployment, add <code>NEXT_PUBLIC_SUPABASE_URL</code> and{" "}
              <code>NEXT_PUBLIC_SUPABASE_ANON_KEY</code> in the hosting
              environment settings, then rebuild the application.
            </p>
          </li>

          <li className="border border-stone-200 bg-white p-6">
            <p className="font-mono text-xs font-medium text-stone-900">
              4. Restart the Next.js server
            </p>
            <p className="mt-2 text-sm leading-relaxed text-stone-600">
              Run <code>npm run dev</code> again, then reload this page. The
              status badge will turn green (<code>Supabase connected</code>)
              and catalogue data will load directly from PostgreSQL.
            </p>
          </li>
        </ol>
      </section>
    </div>
  );
}
