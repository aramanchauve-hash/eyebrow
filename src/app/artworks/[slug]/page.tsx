import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { ArtworkCard } from "@/components/artwork-card";
import { ArtworkStage } from "@/components/artwork-stage";
import { BidPanel } from "@/components/bid-panel";
import { formatEuro, getArtworkDetail } from "@/lib/data/catalog";
import { getSupabaseConfigStatus } from "@/lib/supabase/config";
import type { OwnershipEventType } from "@/types/catalog";

function formatEventTitle(type: OwnershipEventType): string {
  if (type === "auction_won") return "Acquise aux enchères";
  if (type === "buyout_accepted") return "Rachat direct entre collectionneurs";
  if (type === "relisted") return "Remise aux enchères";
  return "Mise en ligne sur eyebrow";
}

function formatEventDate(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return new Intl.DateTimeFormat("fr-FR", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "Europe/Paris",
  }).format(date);
}

function ArtworkSkeleton() {
  return (
    <div className="mx-auto max-w-6xl space-y-8 px-6 py-12 sm:px-10">
      <div className="h-4 w-64 animate-pulse bg-stone-200" />
      <div className="grid gap-10 lg:grid-cols-12">
        <div className="aspect-[4/3] animate-pulse bg-stone-200 lg:col-span-7" />
        <div className="h-96 animate-pulse bg-stone-200 lg:col-span-5" />
      </div>
    </div>
  );
}

async function ArtworkContent({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const { artwork, sale, bids, ownershipEvents, siblingLots } =
    await getArtworkDetail(slug);
  const { configured } = getSupabaseConfigStatus();

  if (!artwork) {
    notFound();
  }

  const provenanceSteps = artwork.provenance
    .split(";")
    .map((step) => step.trim())
    .filter(Boolean);

  return (
    <div className="mx-auto max-w-6xl px-6 py-10 sm:px-10 sm:py-14">
      {/* Breadcrumb */}
      <nav
        aria-label="Fil d'Ariane"
        className="mb-8 flex flex-wrap items-center gap-2 font-mono text-[11px] uppercase tracking-wider text-stone-500"
      >
        <Link href="/" className="hover:text-stone-950">
          Accueil
        </Link>
        <span>/</span>
        <Link
          href={`/sales/${sale?.slug ?? artwork.auctionSlug}`}
          className="hover:text-stone-950"
        >
          {sale
            ? `Vente N° ${String(sale.saleNumber).padStart(2, "0")}`
            : artwork.auctionTitle}
        </Link>
        <span>/</span>
        <span className="text-stone-900">
          Pièce {String(artwork.lotNumber).padStart(2, "0")}
        </span>
      </nav>

      {/* Title block */}
      <header className="mb-8 max-w-3xl space-y-2">
        <p className="font-mono text-[11px] uppercase tracking-[0.2em] text-stone-500">
          {artwork.originCountry}
          {artwork.schoolMovement ? ` · ${artwork.schoolMovement}` : ""}
        </p>
        <h1 className="font-serif text-4xl font-medium leading-tight tracking-tight text-stone-950 sm:text-5xl">
          {artwork.artistName}
          {artwork.artistDates && (
            <span className="ml-2 text-2xl font-normal text-stone-500">
              ({artwork.artistDates})
            </span>
          )}
        </h1>
        <p className="font-serif text-2xl italic text-stone-800 sm:text-3xl">
          {artwork.title},{" "}
          <span className="not-italic text-stone-500">
            {artwork.yearCreated}
          </span>
        </p>
      </header>

      {/* Main 2-column lot layout */}
      <div className="grid items-start gap-10 lg:grid-cols-12">
        {/* Left column: Visual stage + curatorial dossier */}
        <div className="space-y-10 lg:col-span-7">
          <ArtworkStage
            title={artwork.title}
            artistName={artwork.artistName}
            palette={artwork.visualPalette}
            imageUrls={artwork.imageUrls}
            lotNumber={artwork.lotNumber}
          />

          {/* Curator note */}
          <section className="border-l-2 border-stone-900 bg-white px-6 py-5 shadow-xs">
            <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-stone-400">
              L&apos;œil du curateur · {artwork.curatorName}
            </p>
            <p className="mt-2.5 font-serif text-xl leading-relaxed text-stone-900">
              « {artwork.curatorNote} »
            </p>
          </section>

          {/* Technical cartel & condition */}
          <section className="space-y-4 border border-stone-200 bg-white p-6">
            <h2 className="font-mono text-[11px] uppercase tracking-[0.18em] text-stone-500">
              Cartel technique &amp; état de conservation
            </h2>
            <dl className="grid gap-x-8 gap-y-4 border-t border-stone-100 pt-4 text-sm sm:grid-cols-2">
              <div>
                <dt className="font-mono text-[10px] uppercase tracking-wider text-stone-400">
                  Technique
                </dt>
                <dd className="mt-1 text-stone-900">{artwork.medium}</dd>
              </div>
              <div>
                <dt className="font-mono text-[10px] uppercase tracking-wider text-stone-400">
                  Dimensions
                </dt>
                <dd className="mt-1 text-stone-900">{artwork.dimensions}</dd>
              </div>
              <div>
                <dt className="font-mono text-[10px] uppercase tracking-wider text-stone-400">
                  Datation
                </dt>
                <dd className="mt-1 text-stone-900">{artwork.yearCreated}</dd>
              </div>
              <div>
                <dt className="font-mono text-[10px] uppercase tracking-wider text-stone-400">
                  École / Aire géographique
                </dt>
                <dd className="mt-1 text-stone-900">
                  {artwork.originCountry}
                  {artwork.schoolMovement ? ` — ${artwork.schoolMovement}` : ""}
                </dd>
              </div>
            </dl>
            <div className="border-t border-stone-100 pt-4">
              <p className="font-mono text-[10px] uppercase tracking-wider text-stone-400">
                Rapport de condition
              </p>
              <p className="mt-1.5 text-sm leading-relaxed text-stone-700">
                {artwork.conditionReport}
              </p>
            </div>
          </section>

          {/* Provenance timeline */}
          <section className="space-y-4 border border-stone-200 bg-white p-6">
            <h2 className="font-mono text-[11px] uppercase tracking-[0.18em] text-stone-500">
              Provenance &amp; historique des collections
            </h2>
            <ol className="space-y-3 border-t border-stone-100 pt-4">
              {provenanceSteps.map((step, index) => (
                <li key={step} className="flex items-start gap-3 text-sm">
                  <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full border border-stone-300 font-mono text-[10px] text-stone-600">
                    {index + 1}
                  </span>
                  <span className="leading-relaxed text-stone-800">{step}</span>
                </li>
              ))}
            </ol>
          </section>

          {/* Trajectoire sur eyebrow */}
          <section className="space-y-4 border border-stone-200 bg-white p-6">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-mono text-[11px] uppercase tracking-[0.18em] text-stone-500">
                Trajectoire sur eyebrow
              </h2>
              {artwork.status === "sold" && artwork.ownerUsername && (
                <Link
                  href={`/u/${artwork.ownerUsername}`}
                  className="font-mono text-[11px] text-stone-900 underline underline-offset-4"
                >
                  Collection @{artwork.ownerUsername} →
                </Link>
              )}
            </div>

            {ownershipEvents.length === 0 ? (
              <p className="border-t border-stone-100 pt-4 text-sm text-stone-600">
                {artwork.status === "active"
                  ? "Première mise aux enchères sur eyebrow : le futur acquéreur ouvrira la trajectoire de cette pièce dans les collections membres."
                  : "Conservée dans une collection membre ; les prochains échanges et rachats s'inscriront ici automatiquement."}
              </p>
            ) : (
              <ol className="space-y-3 border-t border-stone-100 pt-4">
                {ownershipEvents.map((event) => (
                  <li
                    key={event.id}
                    className="flex flex-wrap items-start justify-between gap-3 border-b border-stone-100 pb-3 last:border-b-0 last:pb-0 text-sm"
                  >
                    <div className="space-y-0.5">
                      <p className="font-medium text-stone-900">
                        {formatEventTitle(event.eventType)}
                        {event.priceEur ? ` · ${formatEuro(event.priceEur)}` : ""}
                      </p>
                      <p className="text-xs text-stone-600">
                        {event.fromUsername && (
                          <>
                            De{" "}
                            <Link
                              href={`/u/${event.fromUsername}`}
                              className="underline underline-offset-2"
                            >
                              @{event.fromUsername}
                            </Link>{" "}
                          </>
                        )}
                        {event.toUsername && (
                          <>
                            vers{" "}
                            <Link
                              href={`/u/${event.toUsername}`}
                              className="font-medium text-stone-900 underline underline-offset-2"
                            >
                              @{event.toUsername}
                            </Link>
                          </>
                        )}
                        {!event.toUsername && event.note ? event.note : ""}
                      </p>
                    </div>
                    <span className="font-mono text-[11px] text-stone-400">
                      {formatEventDate(event.createdAt)}
                    </span>
                  </li>
                ))}
              </ol>
            )}
          </section>

          {/* Current owner / Seller card */}
          <section className="flex flex-wrap items-center justify-between gap-4 border border-stone-200 bg-stone-100/60 px-6 py-4 text-sm">
            <div>
              <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-stone-500">
                {artwork.status === "sold" && artwork.ownerUsername
                  ? "Propriétaire actuel"
                  : "Mise en vente par"}
              </p>
              {artwork.status === "sold" && artwork.ownerUsername ? (
                <>
                  <Link
                    href={`/u/${artwork.ownerUsername}`}
                    className="mt-0.5 inline-block font-medium text-stone-950 underline underline-offset-4"
                  >
                    {artwork.ownerName ?? `@${artwork.ownerUsername}`} (@
                    {artwork.ownerUsername})
                  </Link>
                  <p className="text-xs text-stone-600">
                    {artwork.ownerLocation ?? artwork.sellerLocation}
                  </p>
                </>
              ) : (
                <>
                  <p className="mt-0.5 font-medium text-stone-900">
                    {artwork.sellerLabel}
                  </p>
                  <p className="text-xs text-stone-600">
                    {artwork.sellerLocation}
                  </p>
                </>
              )}
            </div>
            <span className="rounded-full border border-stone-300 bg-white px-3 py-1 font-mono text-[10px] uppercase tracking-wider text-stone-700">
              {artwork.status === "sold"
                ? artwork.openToOffers !== false
                  ? "Collection membre · Offres ouvertes"
                  : "Collection membre"
                : "Pièce curatée · Enchère live"}
            </span>
          </section>
        </div>

        {/* Right column: Sticky BidPanel */}
        <div className="lg:col-span-5">
          <BidPanel
            artwork={artwork}
            initialBids={bids}
            supabaseConfigured={configured}
          />
        </div>
      </div>

      {/* Sibling lots */}
      {siblingLots.length > 0 && (
        <section className="mt-16 border-t border-stone-200 pt-12">
          <div className="mb-8 flex items-baseline justify-between gap-4">
            <h2 className="font-serif text-3xl font-medium text-stone-950">
              Dans la même sélection
            </h2>
            <Link
              href={`/sales/${sale?.slug ?? artwork.auctionSlug}`}
              className="font-mono text-[11px] uppercase tracking-wider text-stone-600 underline underline-offset-4 hover:text-stone-950"
            >
              Tout le catalogue →
            </Link>
          </div>
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {siblingLots.map((lot) => (
              <ArtworkCard key={lot.id} lot={lot} />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}

export default function ArtworkPage({
  params,
}: PageProps<"/artworks/[slug]">) {
  return (
    <Suspense fallback={<ArtworkSkeleton />}>
      <ArtworkContent params={params} />
    </Suspense>
  );
}
