import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { ArtworkCard } from "@/components/artwork-card";
import { getPublicProfileByHandle } from "@/lib/data/catalog";

function ProfileSkeleton() {
  return (
    <div className="mx-auto max-w-6xl space-y-10 px-6 py-12 sm:px-10">
      <div className="h-36 animate-pulse border border-stone-200 bg-white" />
      <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
        <div className="h-80 animate-pulse bg-stone-200" />
        <div className="h-80 animate-pulse bg-stone-200" />
      </div>
    </div>
  );
}

async function PublicProfileContent({
  params,
}: {
  params: Promise<{ handle: string }>;
}) {
  const { handle } = await params;
  const { profile, ownedPieces, activeListings } =
    await getPublicProfileByHandle(handle);

  if (!profile) {
    notFound();
  }

  return (
    <div className="mx-auto max-w-6xl space-y-14 px-6 py-12 sm:px-10 sm:py-16">
      <div>
        <Link
          href="/collections"
          className="font-mono text-[11px] uppercase tracking-wider text-stone-500 transition-colors hover:text-stone-950"
        >
          ← Toutes les collections
        </Link>
      </div>

      <section className="flex flex-col justify-between gap-6 border border-stone-200 bg-white p-8 md:flex-row md:items-center">
        <div className="space-y-3">
          <div className="flex flex-wrap items-center gap-2 font-mono text-[11px] uppercase tracking-wider text-stone-500">
            <span>@{profile.username}</span>
            {profile.location && (
              <>
                <span>·</span>
                <span>{profile.location}</span>
              </>
            )}
            <span>·</span>
            <span>Réputation {profile.reputationScore} pts</span>
          </div>
          <h1 className="font-serif text-4xl font-medium tracking-tight text-stone-950">
            {profile.displayName}
          </h1>
          <p className="max-w-2xl text-sm leading-relaxed text-stone-600">
            {profile.bio ??
              "Collectionneur sur eyebrow. Ses pièces restent conservées chez lui et ouvertes aux échanges ou propositions sérieuses."}
          </p>
        </div>

        <div className="flex flex-wrap gap-3">
          <div className="border border-stone-200 bg-stone-50 px-4 py-3 text-center">
            <p className="font-mono text-[10px] uppercase tracking-wider text-stone-500">
              En collection
            </p>
            <p className="mt-1 font-serif text-2xl text-stone-950">
              {profile.ownedCount}
            </p>
          </div>
          <div className="border border-emerald-700/25 bg-emerald-50/70 px-4 py-3 text-center">
            <p className="font-mono text-[10px] uppercase tracking-wider text-emerald-900">
              Ouvertes aux offres
            </p>
            <p className="mt-1 font-serif text-2xl text-emerald-950">
              {profile.openToOffersCount}
            </p>
          </div>
        </div>
      </section>

      <section className="space-y-6">
        <div className="flex items-baseline justify-between">
          <h2 className="font-serif text-2xl font-medium text-stone-950 sm:text-3xl">
            Collection actuelle ({ownedPieces.length})
          </h2>
          <span className="font-mono text-[11px] text-stone-500">
            Cliquez sur une pièce pour proposer un rachat
          </span>
        </div>

        {ownedPieces.length === 0 ? (
          <div className="border border-stone-200 bg-white p-8 text-sm text-stone-600">
            Aucune pièce acquise n&apos;est encore affichée dans cette collection.
          </div>
        ) : (
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {ownedPieces.map((lot) => (
              <ArtworkCard key={lot.id} lot={lot} />
            ))}
          </div>
        )}
      </section>

      {activeListings.length > 0 && (
        <section className="space-y-6 border-t border-stone-200 pt-12">
          <h2 className="font-serif text-2xl font-medium text-stone-950 sm:text-3xl">
            Mises aux enchères par @{profile.username} ({activeListings.length})
          </h2>
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {activeListings.map((lot) => (
              <ArtworkCard key={lot.id} lot={lot} />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}

export default function PublicProfilePage({
  params,
}: {
  params: Promise<{ handle: string }>;
}) {
  return (
    <Suspense fallback={<ProfileSkeleton />}>
      <PublicProfileContent params={params} />
    </Suspense>
  );
}
