import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { AccountProfileForm } from "@/components/account-profile-form";
import {
  BuyoutOffersManager,
  type AccountBuyoutOfferItem,
} from "@/components/buyout-offers-manager";
import { SupabaseRequiredNotice } from "@/components/supabase-required-notice";
import { formatEuro } from "@/lib/data/catalog";
import { getSupabaseConfigStatus } from "@/lib/supabase/config";
import { createClient } from "@/lib/supabase/server";

interface JoinedBuyoutOfferRow {
  id: string;
  artwork_id: string;
  buyer_id: string;
  seller_id: string;
  amount_eur: number;
  counter_amount_eur: number | null;
  message: string | null;
  status: string;
  created_at: string;
  artworks: {
    slug: string;
    title: string;
    artist_name: string;
  } | null;
}

interface JoinedBidRow {
  id: string;
  amount_eur: number;
  created_at: string;
  artwork_id: string;
  artworks: {
    slug: string;
    lot_number: number;
    title: string;
    artist_name: string;
    current_bid_eur: number | null;
    status: string;
  } | null;
}

const ROLE_LABELS: Record<string, string> = {
  collector: "Collectionneur",
  curator: "Curateur accrédité",
  admin: "Direction curatoriale",
};

const CONSIGNMENT_BADGES: Record<string, { label: string; classes: string }> = {
  pending_curation: {
    label: "En attente de curation",
    classes: "bg-amber-50 text-amber-900",
  },
  approved: {
    label: "Validé",
    classes: "bg-emerald-50 text-emerald-900",
  },
  active: {
    label: "Aux enchères",
    classes: "bg-emerald-50 text-emerald-900",
  },
  sold: {
    label: "Adjugé",
    classes: "bg-stone-900 text-stone-50",
  },
  rejected: {
    label: "Complément demandé",
    classes: "bg-red-50 text-red-900",
  },
  unsold: {
    label: "Non adjugé",
    classes: "bg-stone-100 text-stone-700",
  },
};

function AccountSkeleton() {
  return (
    <div className="mx-auto max-w-5xl space-y-8 px-6 py-12 sm:px-10">
      <div className="h-32 animate-pulse border border-stone-200 bg-white" />
      <div className="grid gap-8 lg:grid-cols-12">
        <div className="h-96 animate-pulse border border-stone-200 bg-white lg:col-span-7" />
        <div className="h-96 animate-pulse border border-stone-200 bg-white lg:col-span-5" />
      </div>
    </div>
  );
}

async function AccountContent({
  searchParams,
}: {
  searchParams: Promise<{ submitted?: string }>;
}) {
  const { configured } = getSupabaseConfigStatus();
  if (!configured) {
    return (
      <SupabaseRequiredNotice
        kicker="Espace collectionneur"
        title="Mon espace"
        description="Profil, enchères en cours, œuvres déposées et adjudications remportées sont réunis ici une fois votre compte ouvert."
        message="Les comptes de collectionneurs s'appuient sur le projet Supabase partagé, qui n'est pas encore relié sur ce poste."
      />
    );
  }

  const { submitted } = await searchParams;
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login?next=/account");
  }

  const [
    { data: profile },
    { data: rawBids },
    { data: submittedArtworks },
    { data: ownedArtworks },
    { data: rawBuyoutOffers },
  ] = await Promise.all([
    supabase
      .from("profiles")
      .select(
        "id, display_name, username, location, bio, role, reputation_score"
      )
      .eq("id", user.id)
      .maybeSingle(),
    supabase
      .from("bids")
      .select(
        "id, amount_eur, created_at, artwork_id, artworks(slug, lot_number, title, artist_name, current_bid_eur, status)"
      )
      .eq("bidder_id", user.id)
      .order("created_at", { ascending: false })
      .limit(30),
    supabase
      .from("artworks")
      .select(
        "id, slug, lot_number, title, artist_name, status, estimate_low_eur, estimate_high_eur, current_bid_eur, rejection_reason"
      )
      .eq("seller_id", user.id)
      .order("created_at", { ascending: false }),
    supabase
      .from("artworks")
      .select(
        "id, slug, lot_number, title, artist_name, winning_bid_eur, last_sale_price_eur, current_bid_eur, open_to_offers, seller_label, seller_location, closed_at"
      )
      .eq("owner_id", user.id)
      .eq("status", "sold")
      .order("closed_at", { ascending: false }),
    supabase
      .from("buyout_offers")
      .select(
        "id, artwork_id, buyer_id, seller_id, amount_eur, counter_amount_eur, message, status, created_at, artworks(slug, title, artist_name)"
      )
      .or(`buyer_id.eq.${user.id},seller_id.eq.${user.id}`)
      .order("created_at", { ascending: false })
      .limit(30),
  ]);

  const rawOfferRows = (rawBuyoutOffers ?? []) as unknown as JoinedBuyoutOfferRow[];
  const counterpartyIds = Array.from(
    new Set(
      rawOfferRows
        .map((offer) =>
          offer.seller_id === user.id ? offer.buyer_id : offer.seller_id
        )
        .filter(Boolean)
    )
  );
  const counterpartyLookup = new Map<
    string,
    { display_name: string; username: string | null }
  >();
  if (counterpartyIds.length > 0) {
    const { data: counterparties } = await supabase
      .from("profiles")
      .select("id, display_name, username")
      .in("id", counterpartyIds);
    for (const cp of counterparties ?? []) {
      counterpartyLookup.set(cp.id, {
        display_name: cp.display_name,
        username: cp.username,
      });
    }
  }

  const mapAccountOffer = (
    row: JoinedBuyoutOfferRow,
    counterpartyId: string
  ): AccountBuyoutOfferItem => {
    const cp = counterpartyLookup.get(counterpartyId);
    return {
      id: row.id,
      artworkId: row.artwork_id,
      artworkSlug: row.artworks?.slug ?? "",
      artworkTitle: row.artworks?.title ?? "Œuvre eyebrow",
      artistName: row.artworks?.artist_name ?? "Artiste",
      counterpartyName: cp?.display_name ?? "Collectionneur",
      counterpartyUsername: cp?.username ?? null,
      amountEur: row.amount_eur,
      counterAmountEur: row.counter_amount_eur,
      message: row.message,
      status: row.status as AccountBuyoutOfferItem["status"],
      createdAt: row.created_at,
    };
  };

  const incomingOffers: AccountBuyoutOfferItem[] = rawOfferRows
    .filter((row) => row.seller_id === user.id && Boolean(row.artworks))
    .map((row) => mapAccountOffer(row, row.buyer_id));

  const sentOffers: AccountBuyoutOfferItem[] = rawOfferRows
    .filter((row) => row.buyer_id === user.id && Boolean(row.artworks))
    .map((row) => mapAccountOffer(row, row.seller_id));

  // Aggregate collector's highest bid per lot
  const lotMap = new Map<
    string,
    {
      artworkId: string;
      slug: string;
      lotNumber: number;
      title: string;
      artistName: string;
      myMaxBid: number;
      currentBid: number | null;
      status: string;
    }
  >();

  for (const row of (rawBids ?? []) as unknown as JoinedBidRow[]) {
    if (!row.artworks) continue;
    const existing = lotMap.get(row.artwork_id);
    if (!existing || row.amount_eur > existing.myMaxBid) {
      lotMap.set(row.artwork_id, {
        artworkId: row.artwork_id,
        slug: row.artworks.slug,
        lotNumber: row.artworks.lot_number,
        title: row.artworks.title,
        artistName: row.artworks.artist_name,
        myMaxBid: row.amount_eur,
        currentBid: row.artworks.current_bid_eur,
        status: row.artworks.status,
      });
    }
  }

  const participatedLots = Array.from(lotMap.values());
  const consignments = submittedArtworks ?? [];
  const ownedLots = ownedArtworks ?? [];
  const displayName =
    profile?.display_name ??
    (typeof user.user_metadata?.display_name === "string"
      ? user.user_metadata.display_name
      : null) ??
    user.email?.split("@")[0] ??
    "Collectionneur";
  const location =
    profile?.location ??
    (typeof user.user_metadata?.location === "string"
      ? user.user_metadata.location
      : "");
  const role = profile?.role ?? "collector";
  const roleLabel = ROLE_LABELS[role] ?? "Collectionneur";
  const canCurate = role === "curator" || role === "admin";

  return (
    <div className="mx-auto max-w-5xl space-y-10 px-6 py-12 sm:px-10">
      {submitted === "1" && (
        <div className="border border-emerald-200 bg-emerald-50 px-5 py-4 text-sm text-emerald-950">
          <strong>Dossier transmis à la salle de curation.</strong> Votre œuvre
          apparaît ci-dessous ; dès sa validation par un curateur, vous
          recevrez <strong>+10 pts de réputation</strong> et elle entrera dans
          le catalogue des enchères.
        </div>
      )}

      {/* Header summary card */}
      <section className="flex flex-wrap items-center justify-between gap-6 border border-stone-200 bg-white p-6 sm:p-8">
        <div className="space-y-2">
          <div className="flex flex-wrap items-center gap-2.5 font-mono text-[10px] uppercase tracking-[0.18em]">
            <span className="rounded-full bg-stone-950 px-2.5 py-0.5 text-stone-50">
              {roleLabel}
            </span>
            <span className="rounded-full border border-stone-300 px-2.5 py-0.5 text-stone-600">
              Réputation : {profile?.reputation_score ?? 0} pts
            </span>
          </div>

          <h1 className="font-serif text-4xl font-medium text-stone-950">
            {displayName}
          </h1>

          <p className="text-xs text-stone-500">
            {user.email} · Signature en vente :{" "}
            <span className="font-mono text-stone-800">
              Collectionneur · {location || "Europe"}
            </span>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {profile?.username && (
            <Link
              href={`/u/${profile.username}`}
              className="border border-stone-900 bg-stone-950 px-4 py-2 text-xs font-medium text-stone-50 transition-colors hover:bg-stone-800"
            >
              Ma vitrine @{profile.username} →
            </Link>
          )}
          {canCurate && (
            <Link
              href="/curation"
              className="border border-amber-700/40 bg-amber-50 px-4 py-2 text-xs font-medium text-amber-950 transition-colors hover:border-amber-700"
            >
              Salle de curation →
            </Link>
          )}
          <form action="/auth/signout" method="post">
            <button
              type="submit"
              className="border border-stone-300 bg-white px-4 py-2 text-xs font-medium text-stone-800 transition-colors hover:border-stone-600 hover:text-stone-950"
            >
              Se déconnecter
            </button>
          </form>
        </div>
      </section>

      {ownedLots.length > 0 && (
        <section className="space-y-4 border border-emerald-200 bg-emerald-50/40 p-6">
          <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-emerald-200/70 pb-3">
            <div>
              <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-emerald-800">
                Pièces conservées chez vous
              </p>
              <h2 className="mt-1 font-serif text-2xl font-medium text-stone-950">
                Ma collection ({ownedLots.length})
              </h2>
            </div>
            <span className="font-mono text-[11px] text-stone-600">
              Cliquez sur une pièce pour régler vos offres ou relancer une enchère
            </span>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            {ownedLots.map((lot) => (
              <Link
                key={lot.id}
                href={`/artworks/${lot.slug}`}
                className="flex flex-col justify-between border border-emerald-200 bg-white p-4 transition-colors hover:border-emerald-500"
              >
                <div className="space-y-1">
                  <div className="flex items-center justify-between font-mono text-[10px] uppercase tracking-wider text-stone-500">
                    <span>Pièce {String(lot.lot_number).padStart(2, "0")}</span>
                    <span
                      className={
                        lot.open_to_offers
                          ? "rounded-full border border-emerald-700/30 bg-emerald-50 px-2 py-0.5 text-emerald-900"
                          : "rounded-full bg-stone-200 px-2 py-0.5 text-stone-700"
                      }
                    >
                      {lot.open_to_offers ? "Ouverte aux offres" : "Hors marché"}
                    </span>
                  </div>
                  <p className="font-serif text-xl font-medium text-stone-950">
                    {lot.artist_name}
                  </p>
                  <p className="font-serif text-base italic text-stone-700">
                    {lot.title}
                  </p>
                </div>

                <div className="mt-4 flex items-center justify-between border-t border-stone-100 pt-3 font-mono text-xs">
                  <span className="text-stone-500">Dernier prix</span>
                  <span className="font-medium text-stone-950">
                    {formatEuro(
                      lot.last_sale_price_eur ??
                        lot.winning_bid_eur ??
                        lot.current_bid_eur ??
                        0
                    )}{" "}
                    →
                  </span>
                </div>
              </Link>
            ))}
          </div>
        </section>
      )}

      <BuyoutOffersManager
        incomingOffers={incomingOffers}
        sentOffers={sentOffers}
      />

      <div className="grid items-start gap-8 lg:grid-cols-12">
        <div className="space-y-8 lg:col-span-7">
          <AccountProfileForm
            userId={user.id}
            initialDisplayName={displayName}
            initialUsername={profile?.username ?? ""}
            initialLocation={location ?? ""}
            initialBio={profile?.bio ?? ""}
          />

          {/* Seller Consignments */}
          <section className="space-y-4 border border-stone-200 bg-white p-6">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-stone-100 pb-3">
              <div>
                <h2 className="font-serif text-2xl font-medium text-stone-950">
                  Mes œuvres déposées
                </h2>
                <p className="mt-1 text-xs text-stone-500">
                  Suivi de vos propositions soumises à la curation.
                </p>
              </div>
              <Link
                href="/sell"
                className="bg-stone-950 px-4 py-2 text-xs font-medium text-stone-50 transition-colors hover:bg-stone-800"
              >
                + Proposer une œuvre
              </Link>
            </div>

            {consignments.length === 0 ? (
              <p className="py-2 text-sm text-stone-600">
                Vous n&apos;avez pas encore proposé d&apos;œuvre à la vente.
              </p>
            ) : (
              <ul className="divide-y divide-stone-100">
                {consignments.map((item) => {
                  const badge = CONSIGNMENT_BADGES[item.status] ?? {
                    label: item.status,
                    classes: "bg-stone-100 text-stone-700",
                  };
                  const isPublic =
                    item.status === "approved" ||
                    item.status === "active" ||
                    item.status === "sold" ||
                    item.status === "unsold";

                  return (
                    <li key={item.id} className="space-y-2 py-4 first:pt-1 last:pb-1">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span
                          className={`rounded-full px-2.5 py-0.5 font-mono text-[10px] ${badge.classes}`}
                        >
                          {badge.label}
                        </span>
                        <span className="font-mono text-xs text-stone-500">
                          Est. {formatEuro(item.estimate_low_eur)} –{" "}
                          {formatEuro(item.estimate_high_eur)}
                        </span>
                      </div>

                      {isPublic ? (
                        <Link
                          href={`/artworks/${item.slug}`}
                          className="block font-serif text-xl text-stone-950 hover:underline"
                        >
                          {item.artist_name} —{" "}
                          <span className="italic">{item.title}</span> →
                        </Link>
                      ) : (
                        <p className="font-serif text-xl text-stone-950">
                          {item.artist_name} —{" "}
                          <span className="italic">{item.title}</span>
                        </p>
                      )}

                      {item.rejection_reason && (
                        <p className="border-l-2 border-red-300 bg-red-50/70 px-3 py-2 text-xs text-red-900">
                          Retour curatorial : {item.rejection_reason}
                        </p>
                      )}
                    </li>
                  );
                })}
              </ul>
            )}
          </section>
        </div>

        <aside className="space-y-4 border border-stone-200 bg-white p-6 lg:col-span-5">
          <div className="border-b border-stone-100 pb-3">
            <h2 className="font-serif text-2xl font-medium text-stone-950">
              Mes enchères en cours
            </h2>
            <p className="mt-1 text-xs text-stone-500">
              Suivi de vos positions sur les lots du catalogue.
            </p>
          </div>

          {participatedLots.length === 0 ? (
            <div className="space-y-3 py-4 text-sm text-stone-600">
              <p>Vous n&apos;avez pas encore posé d&apos;enchère.</p>
              <Link
                href="/#lots"
                className="inline-block font-mono text-[11px] uppercase tracking-wider text-stone-950 underline underline-offset-4"
              >
                Parcourir les lots ouverts →
              </Link>
            </div>
          ) : (
            <ul className="divide-y divide-stone-100">
              {participatedLots.map((item) => {
                const isLeading =
                  item.currentBid !== null && item.myMaxBid >= item.currentBid;
                const isWon = item.status === "sold" && isLeading;
                const isClosed =
                  item.status === "sold" || item.status === "unsold";

                const badgeClasses = isWon
                  ? "bg-stone-950 text-stone-50"
                  : isClosed
                    ? "bg-stone-100 text-stone-700"
                    : isLeading
                      ? "bg-emerald-50 text-emerald-900"
                      : "bg-amber-50 text-amber-900";
                const badgeLabel = isWon
                  ? "Remporté"
                  : isClosed
                    ? "Clôturé"
                    : isLeading
                      ? "En tête"
                      : "Surenchéri";

                return (
                  <li key={item.artworkId} className="py-3.5 first:pt-1 last:pb-1">
                    <Link
                      href={`/artworks/${item.slug}`}
                      className="group block space-y-1.5"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono text-[10px] uppercase tracking-wider text-stone-400">
                          Lot {String(item.lotNumber).padStart(2, "0")}
                        </span>
                        <span
                          className={`rounded-full px-2 py-0.5 font-mono text-[10px] ${badgeClasses}`}
                        >
                          {badgeLabel}
                        </span>
                      </div>
                      <p className="font-serif text-lg text-stone-950 group-hover:underline">
                        {item.artistName} —{" "}
                        <span className="italic">{item.title}</span>
                      </p>
                      <div className="flex items-center justify-between font-mono text-xs text-stone-600">
                        <span>Votre offre : {formatEuro(item.myMaxBid)}</span>
                        <span>
                          Actuel :{" "}
                          {item.currentBid !== null
                            ? formatEuro(item.currentBid)
                            : "—"}
                        </span>
                      </div>
                    </Link>
                  </li>
                );
              })}
            </ul>
          )}
        </aside>
      </div>
    </div>
  );
}

export default function AccountPage({
  searchParams,
}: {
  searchParams: Promise<{ submitted?: string }>;
}) {
  return (
    <Suspense fallback={<AccountSkeleton />}>
      <AccountContent searchParams={searchParams} />
    </Suspense>
  );
}
