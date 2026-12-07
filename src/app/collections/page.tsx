import Link from "next/link";
import { Suspense } from "react";
import { ArtworkCard } from "@/components/artwork-card";
import { ArtworkPlate } from "@/components/artwork-plate";
import { getCollectionsDirectory } from "@/lib/data/catalog";

function CollectionsSkeleton() {
  return (
    <div className="mx-auto max-w-6xl space-y-12 px-6 py-12 sm:px-10">
      <div className="space-y-4">
        <div className="h-4 w-48 animate-pulse bg-stone-200" />
        <div className="h-12 w-2/3 animate-pulse bg-stone-200" />
      </div>
      <div className="grid gap-6 md:grid-cols-2">
        <div className="h-64 animate-pulse bg-stone-200" />
        <div className="h-64 animate-pulse bg-stone-200" />
      </div>
    </div>
  );
}

async function CollectionsContent() {
  const { collectors, openOfferPieces } = await getCollectionsDirectory();

  return (
    <div className="mx-auto max-w-6xl space-y-16 px-6 py-12 sm:px-10 sm:py-16">
      <section className="space-y-4 border-b border-stone-200 pb-10">
        <p className="font-mono text-[11px] uppercase tracking-[0.22em] text-stone-500">
          Collections membres · Réseau vivant
        </p>
        <div className="flex flex-col justify-between gap-6 lg:flex-row lg:items-end">
          <div className="max-w-2xl space-y-3">
            <h1 className="font-serif text-4xl font-medium tracking-tight text-stone-950 sm:text-5xl">
              Les pièces chez leurs collectionneurs.
            </h1>
            <p className="text-sm leading-relaxed text-stone-600 sm:text-base">
              Chaque œuvre acquise sur eyebrow rejoint la vitrine publique de son
              propriétaire. Quand le badge est ouvert, vous pouvez lui proposer un
              rachat ou une contre-offre directe, sans attendre la prochaine vente.
            </p>
          </div>
          <Link
            href="/account"
            className="inline-flex shrink-0 items-center gap-2 border border-stone-300 bg-white px-5 py-2.5 text-sm font-medium text-stone-900 transition-colors hover:border-stone-500"
          >
            Gérer ma collection →
          </Link>
        </div>
      </section>

      <section className="space-y-6">
        <div className="flex items-baseline justify-between">
          <h2 className="font-serif text-2xl font-medium text-stone-950 sm:text-3xl">
            Collectionneurs actifs ({collectors.length})
          </h2>
          <span className="font-mono text-[11px] uppercase tracking-wider text-stone-500">
            Profils publics @handle
          </span>
        </div>

        {collectors.length === 0 ? (
          <div className="border border-stone-200 bg-white p-8 text-sm text-stone-600">
            Les profils publics de collectionneurs apparaîtront ici dès que les
            premiers comptes seront connectés à Supabase.
          </div>
        ) : (
          <div className="grid gap-6 md:grid-cols-2">
            {collectors.map((collector) => (
              <Link
                key={collector.id}
                href={`/u/${collector.username}`}
                className="group flex flex-col justify-between border border-stone-200 bg-white p-6 transition-all hover:border-stone-400 hover:shadow-sm"
              >
                <div>
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <p className="font-mono text-[11px] uppercase tracking-wider text-stone-500">
                        @{collector.username}
                        {collector.location ? ` · ${collector.location}` : ""}
                      </p>
                      <h3 className="mt-1 font-serif text-2xl font-medium text-stone-950 group-hover:underline group-hover:underline-offset-4">
                        {collector.displayName}
                      </h3>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="rounded-full border border-stone-200 bg-stone-50 px-2.5 py-0.5 font-mono text-[10px] uppercase tracking-wider text-stone-700">
                        {collector.ownedCount} pièce
                        {collector.ownedCount > 1 ? "s" : ""}
                      </span>
                      {collector.openToOffersCount > 0 && (
                        <span className="rounded-full border border-emerald-700/30 bg-emerald-50 px-2.5 py-0.5 font-mono text-[10px] uppercase tracking-wider text-emerald-900">
                          {collector.openToOffersCount} ouverte
                          {collector.openToOffersCount > 1 ? "s" : ""} aux offres
                        </span>
                      )}
                    </div>
                  </div>

                  {collector.bio && (
                    <p className="mt-3 line-clamp-2 text-sm text-stone-600">
                      {collector.bio}
                    </p>
                  )}

                  {collector.previewPieces.length > 0 && (
                    <div className="mt-5 grid grid-cols-3 gap-3">
                      {collector.previewPieces.map((piece) => (
                        <div key={piece.id} className="space-y-1">
                          <ArtworkPlate
                            title={piece.title}
                            artistName={piece.artistName}
                            palette={piece.visualPalette}
                            imageUrls={piece.imageUrls}
                            lotNumber={piece.lotNumber}
                          />
                          <p className="truncate font-serif text-xs text-stone-800">
                            {piece.artistName}
                          </p>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <div className="mt-6 flex items-center justify-between border-t border-stone-100 pt-3 font-mono text-[11px] text-stone-600">
                  <span>Réputation · {collector.reputationScore} pts</span>
                  <span className="text-stone-900 group-hover:underline">
                    Voir la collection →
                  </span>
                </div>
              </Link>
            ))}
          </div>
        )}
      </section>

      <section className="space-y-6 border-t border-stone-200 pt-12">
        <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-end">
          <div>
            <p className="font-mono text-[11px] uppercase tracking-[0.2em] text-emerald-800">
              Rachat direct possible
            </p>
            <h2 className="mt-1 font-serif text-2xl font-medium text-stone-950 sm:text-3xl">
              Pièces ouvertes aux offres ({openOfferPieces.length})
            </h2>
          </div>
          <p className="max-w-md text-xs text-stone-600">
            Proposez un montant libre au détenteur actuel ; il peut accepter,
            contre-proposer ou refuser sans engagement.
          </p>
        </div>

        {openOfferPieces.length === 0 ? (
          <div className="border border-stone-200 bg-white p-8 text-sm text-stone-600">
            Aucune pièce n&apos;est actuellement marquée ouverte aux offres.
          </div>
        ) : (
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {openOfferPieces.map((lot) => (
              <ArtworkCard key={lot.id} lot={lot} />
            ))}
          </div>
        )}
      </section>
    </div>
  );
}

export default function CollectionsPage() {
  return (
    <Suspense fallback={<CollectionsSkeleton />}>
      <CollectionsContent />
    </Suspense>
  );
}
