import Link from "next/link";
import { Suspense } from "react";
import { ArtworkPlate } from "@/components/artwork-plate";
import { DiscoveryFeed } from "@/components/discovery-feed";
import { formatClosingSchedule, formatEuro, getHomeData } from "@/lib/data/catalog";

function HomeSkeleton() {
  return (
    <div className="mx-auto max-w-6xl space-y-16 px-6 py-12 sm:px-10">
      <div className="grid gap-10 lg:grid-cols-12">
        <div className="space-y-4 lg:col-span-6">
          <div className="h-4 w-48 animate-pulse bg-stone-200" />
          <div className="h-14 w-full animate-pulse bg-stone-200" />
          <div className="h-24 w-5/6 animate-pulse bg-stone-200" />
        </div>
        <div className="aspect-[4/3] w-full animate-pulse bg-stone-200 lg:col-span-6" />
      </div>
    </div>
  );
}

async function HomeContent() {
  const { mode, auctions, artworks } = await getHomeData();
  const featuredSale = auctions[0];
  const featuredLot =
    artworks.find((lot) => lot.status === "active") ?? artworks[0];
  const activeCount = artworks.filter((lot) => lot.status === "active").length;
  const openOffersCount = artworks.filter(
    (lot) => lot.status === "sold" && lot.openToOffers !== false
  ).length;

  return (
    <div className="mx-auto max-w-6xl px-6 py-12 sm:px-10 sm:py-16">
      {/* Mode indicator banner when running before .env.local / migrations */}
      {mode !== "supabase" && (
        <div className="mb-10 flex flex-wrap items-center justify-between gap-3 border border-amber-300/80 bg-amber-50/70 px-4 py-2.5 text-xs text-stone-700">
          <span>
            <strong>Mode maquette éditoriale</strong> — Les ventes et lots
            affichés utilisent le catalogue de démonstration local en attendant
            la connexion au projet Supabase partagé.
          </span>
          <Link
            href="/setup"
            className="font-mono text-[11px] font-medium uppercase tracking-wider text-stone-900 underline underline-offset-4"
          >
            Voir le guide de connexion →
          </Link>
        </div>
      )}

      {/* 1. Hero — Elevated Vinted : Enchères & Collections */}
      <section className="grid items-center gap-10 border-b border-stone-200 pb-14 lg:grid-cols-12 lg:gap-12">
        <div className="space-y-6 lg:col-span-6">
          <div className="flex flex-wrap items-center gap-3 font-mono text-[11px] uppercase tracking-[0.2em] text-stone-500">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-700/30 bg-emerald-50 px-2.5 py-0.5 text-emerald-900">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-600" />
              {activeCount} enchères live
            </span>
            <span>·</span>
            <span>{openOffersCount} pièces ouvertes aux offres</span>
          </div>

          <h1 className="font-serif text-4xl font-medium leading-[1.08] tracking-tight text-stone-950 sm:text-5xl">
            Les œuvres circulent de collection en collection.
          </h1>

          <p className="text-base leading-relaxed text-stone-600 sm:text-lg">
            Enchérissez en direct sur des pièces sélectionnées, ou proposez un
            rachat directement au membre qui l&apos;expose déjà chez lui —
            sans coffre-fort imposé ni opacité.
          </p>

          <div className="flex flex-wrap items-center gap-3 pt-2">
            <Link
              href="/#lots"
              className="inline-flex items-center gap-2 bg-stone-950 px-6 py-3 text-sm font-medium text-stone-50 transition-colors hover:bg-stone-800"
            >
              Explorer le catalogue
              <span aria-hidden="true">→</span>
            </Link>
            <Link
              href="/collections"
              className="inline-flex items-center gap-2 border border-stone-300 bg-white px-5 py-3 text-sm font-medium text-stone-800 transition-colors hover:border-stone-500 hover:text-stone-950"
            >
              Voir les collections
            </Link>
            <Link
              href="/sell"
              className="inline-flex items-center gap-2 border border-stone-200 px-4 py-3 text-sm text-stone-700 transition-colors hover:border-stone-400 hover:text-stone-950"
            >
              Vendre une pièce
            </Link>
          </div>

          {featuredSale && (
            <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5 border-t border-stone-200 pt-5 font-mono text-[11px] text-stone-500">
              <span>Sélection du moment : {featuredSale.title}</span>
              <Link
                href={`/sales/${featuredSale.slug}`}
                className="text-stone-900 underline underline-offset-4"
              >
                Ouvrir la vente →
              </Link>
            </div>
          )}
        </div>

        <div className="lg:col-span-6">
          {featuredLot && (
            <Link href={`/artworks/${featuredLot.slug}`} className="group block">
              <ArtworkPlate
                title={featuredLot.title}
                artistName={featuredLot.artistName}
                palette={featuredLot.visualPalette}
                imageUrls={featuredLot.imageUrls}
                lotNumber={featuredLot.lotNumber}
                className="transition-transform duration-300 group-hover:scale-[1.01]"
              />
              <div className="mt-3 flex items-baseline justify-between gap-4 px-1">
                <p className="font-serif text-lg text-stone-900">
                  {featuredLot.artistName},{" "}
                  <span className="italic">{featuredLot.title}</span>
                </p>
                <span className="shrink-0 font-mono text-[11px] uppercase tracking-wider text-stone-700">
                  {formatEuro(
                    featuredLot.currentBidEur ?? featuredLot.startingPriceEur
                  )}{" "}
                  →
                </span>
              </div>
            </Link>
          )}
        </div>
      </section>

      {/* 2. Fil découverte filtrable (Enchères live + Pièces en collection) */}
      <section id="lots" className="border-b border-stone-200 py-14">
        <div className="mb-6 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div className="space-y-2">
            <p className="font-mono text-[11px] uppercase tracking-[0.2em] text-stone-500">
              Catalogue vivant
            </p>
            <h2 className="font-serif text-3xl font-medium tracking-tight text-stone-950 sm:text-4xl">
              En circulation maintenant
            </h2>
          </div>
          <p className="max-w-md text-sm text-stone-600">
            Basculez entre les enchères en direct et les œuvres déjà acquises
            dont les propriétaires acceptent les offres de rachat.
          </p>
        </div>

        <DiscoveryFeed artworks={artworks} />
      </section>

      {/* 3. Calendrier des ventes thématiques */}
      <section id="ventes" className="border-b border-stone-200 py-16">
        <div className="mb-10 space-y-2">
          <p className="font-mono text-[11px] uppercase tracking-[0.2em] text-stone-500">
            Programmation éditoriale
          </p>
          <h2 className="font-serif text-3xl font-medium tracking-tight text-stone-950 sm:text-4xl">
            Ventes thématiques en cours &amp; à venir
          </h2>
        </div>

        <div className="grid gap-6 md:grid-cols-3">
          {auctions.map((sale) => {
            const saleLotCount = artworks.filter(
              (lot) => lot.auctionSlug === sale.slug
            ).length;
            const isLive = sale.status === "live";

            return (
              <Link
                key={sale.id}
                href={`/sales/${sale.slug}`}
                className="group flex flex-col justify-between border border-stone-200 bg-white p-6 transition-all hover:border-stone-400 hover:shadow-sm"
              >
                <div className="space-y-4">
                  <div className="flex items-center justify-between gap-2 font-mono text-[10px] uppercase tracking-[0.18em]">
                    <span className="text-stone-500">
                      Vente N° {String(sale.saleNumber).padStart(2, "0")}
                    </span>
                    <span
                      className={
                        isLive
                          ? "rounded-full bg-emerald-50 px-2 py-0.5 text-emerald-900"
                          : "rounded-full bg-stone-100 px-2 py-0.5 text-stone-600"
                      }
                    >
                      {isLive ? "En cours" : "Prochainement"}
                    </span>
                  </div>

                  <p className="font-mono text-[11px] text-stone-500">
                    {sale.themeTag}
                  </p>

                  <h3 className="font-serif text-2xl font-medium leading-snug text-stone-950 group-hover:underline group-hover:underline-offset-4">
                    {sale.title}
                  </h3>

                  <p className="text-sm leading-relaxed text-stone-600">
                    {sale.subtitle}
                  </p>
                </div>

                <div className="mt-8 flex items-center justify-between border-t border-stone-100 pt-4 font-mono text-[11px] text-stone-600">
                  <span>
                    {saleLotCount > 0
                      ? `${saleLotCount} lot${saleLotCount > 1 ? "s" : ""}`
                      : "Catalogue en préparation"}
                  </span>
                  <span>{formatClosingSchedule(sale.endsAt)}</span>
                </div>
              </Link>
            );
          })}
        </div>
      </section>

      {/* 4. Comment circule une œuvre sur eyebrow */}
      <section id="personal-shopper" className="pt-16">
        <div className="mb-10 max-w-2xl space-y-2">
          <p className="font-mono text-[11px] uppercase tracking-[0.2em] text-stone-500">
            Le modèle eyebrow
          </p>
          <h2 className="font-serif text-3xl font-medium tracking-tight text-stone-950 sm:text-4xl">
            Un second marché fluide où la vie de l&apos;œuvre continue après le
            marteau.
          </h2>
        </div>

        <div className="grid gap-6 md:grid-cols-3">
          <div className="border border-stone-200 bg-white p-6">
            <p className="font-mono text-[11px] uppercase tracking-[0.18em] text-stone-400">
              01 · Enchères &amp; curation
            </p>
            <h3 className="mt-3 font-serif text-2xl font-medium text-stone-950">
              Temps fort sur pièces choisies
            </h3>
            <p className="mt-3 text-sm leading-relaxed text-stone-600">
              Chaque pièce proposée par un membre est validée par nos curateurs
              avant d&apos;ouvrir une enchère transparente en temps réel.
            </p>
          </div>

          <div className="border border-stone-200 bg-white p-6">
            <p className="font-mono text-[11px] uppercase tracking-[0.18em] text-stone-400">
              02 · Rachat post-vente
            </p>
            <h3 className="mt-3 font-serif text-2xl font-medium text-stone-950">
              Offre directe au propriétaire
            </h3>
            <p className="mt-3 text-sm leading-relaxed text-stone-600">
              Une pièce vous a échappé ? Tant qu&apos;elle reste ouverte aux offres
              chez son détenteur actuel, proposez un montant ou négociez une
              contre-offre.
            </p>
          </div>

          <div className="border border-stone-200 bg-white p-6">
            <p className="font-mono text-[11px] uppercase tracking-[0.18em] text-stone-400">
              03 · Trajectoire vivante
            </p>
            <h3 className="mt-3 font-serif text-2xl font-medium text-stone-950">
              Revente &amp; provenance continue
            </h3>
            <p className="mt-3 text-sm leading-relaxed text-stone-600">
              Chaque passage de main reste inscrit sur la fiche de l&apos;œuvre.
              Son propriétaire peut à tout moment l&apos;exposer ou la remettre aux
              enchères.
            </p>
          </div>
        </div>
      </section>
    </div>
  );
}

export default function HomePage() {
  return (
    <Suspense fallback={<HomeSkeleton />}>
      <HomeContent />
    </Suspense>
  );
}
