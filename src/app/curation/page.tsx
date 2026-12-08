import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import {
  CurationReviewCard,
  type CurationAuctionOption,
  type PendingArtworkRow,
} from "@/components/curation-review-card";
import {
  CurationSalesManager,
  type ActiveLotSummary,
  type ManagedSale,
} from "@/components/curation-sales-manager";
import {
  CurationTeamManager,
  type TeamMemberRow,
} from "@/components/curation-team-manager";
import { SupabaseRequiredNotice } from "@/components/supabase-required-notice";
import { getSupabaseConfigStatus } from "@/lib/supabase/config";
import { createClient } from "@/lib/supabase/server";

function CurationSkeleton() {
  return (
    <div className="mx-auto max-w-6xl space-y-8 px-6 py-12 sm:px-10">
      <div className="h-12 w-1/2 animate-pulse bg-stone-200" />
      <div className="h-96 animate-pulse border border-stone-200 bg-white" />
    </div>
  );
}

async function CurationContent() {
  const { configured } = getSupabaseConfigStatus();
  if (!configured) {
    return (
      <SupabaseRequiredNotice
        kicker="Double étage curatorial"
        title="Salle de curation"
        description="Validation des dépôts en attente, programmation et clôture des ventes thématiques, accréditations curatoriales."
        message="La salle de curation s'appuie sur le projet Supabase partagé, qui n'est pas encore relié sur ce poste."
      />
    );
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login?next=/curation");
  }

  const { data: profile } = await supabase
    .from("profiles")
    .select("id, display_name, location, role, reputation_score")
    .eq("id", user.id)
    .maybeSingle();

  const role = profile?.role ?? "collector";
  const canCurate = role === "curator" || role === "admin";
  const isAdmin = role === "admin";

  if (!canCurate) {
    const score = profile?.reputation_score ?? 0;
    const target = 50;
    const progressPct = Math.min(100, Math.round((score / target) * 100));

    return (
      <div className="mx-auto max-w-3xl space-y-8 px-6 py-12 sm:px-10 sm:py-16">
        <div className="space-y-3 border-b border-stone-200 pb-6">
          <p className="font-mono text-[11px] uppercase tracking-[0.2em] text-stone-500">
            Double étage curatorial · Phase 2
          </p>
          <h1 className="font-serif text-4xl font-medium text-stone-950">
            Accréditation curatoriale
          </h1>
          <p className="text-sm leading-relaxed text-stone-600">
            La salle de curation est réservée aux curateurs fondateurs et aux
            collectionneurs accrédités par la qualité de leurs dépôts et leur
            réputation.
          </p>
        </div>

        <section className="space-y-4 border border-stone-200 bg-white p-6">
          <div className="flex items-baseline justify-between gap-4">
            <span className="font-mono text-xs uppercase tracking-wider text-stone-500">
              Votre score de réputation
            </span>
            <span className="font-mono text-sm font-medium text-stone-950">
              {score} / {target} pts
            </span>
          </div>
          <div className="h-2 w-full bg-stone-100">
            <div
              className="h-full bg-stone-900 transition-all"
              style={{ width: `${progressPct}%` }}
            />
          </div>
          <p className="text-xs leading-relaxed text-stone-600">
            Chaque œuvre que vous proposez et qui est retenue en vente vous
            rapporte <strong>+10 points</strong> (et +5 points par adjudication
            finalisée). À 50 points, votre profil devient éligible au statut de
            curateur communautaire.
          </p>
          <div className="flex flex-wrap gap-4 pt-2">
            <Link
              href="/sell"
              className="bg-stone-950 px-5 py-2.5 text-xs font-medium text-stone-50 hover:bg-stone-800"
            >
              Proposer une œuvre →
            </Link>
            <Link
              href="/account"
              className="border border-stone-300 bg-white px-4 py-2.5 text-xs text-stone-800 hover:border-stone-500"
            >
              Retour à mon espace
            </Link>
          </div>
        </section>
      </div>
    );
  }

  const [
    { data: pendingData },
    { data: reviewedData },
    { data: allAuctionsData },
    { data: activeLotsData },
    { data: allProfilesData },
  ] = await Promise.all([
    supabase
      .from("artworks")
      .select(
        "id, slug, lot_number, auction_id, seller_label, seller_location, artist_name, artist_dates, title, year_created, origin_country, school_movement, medium, dimensions, condition_report, provenance, curator_note, visual_palette, image_urls, estimate_low_eur, estimate_high_eur, starting_price_eur, reserve_price_eur, created_at"
      )
      .eq("status", "pending_curation")
      .order("created_at", { ascending: true }),
    supabase
      .from("artworks")
      .select("id, slug, artist_name, title, status, lot_number, created_at")
      .in("status", ["active", "sold", "unsold", "rejected"])
      .order("created_at", { ascending: false })
      .limit(8),
    supabase
      .from("auctions")
      .select(
        "id, slug, sale_number, title, subtitle, theme_tag, status, starts_at, ends_at"
      )
      .order("sale_number", { ascending: false }),
    supabase
      .from("artworks")
      .select(
        "id, slug, lot_number, auction_id, artist_name, title, current_bid_eur, starting_price_eur, reserve_price_eur, bids_count, status"
      )
      .in("status", ["approved", "active", "sold", "unsold"])
      .order("lot_number", { ascending: true }),
    isAdmin
      ? supabase
          .from("profiles")
          .select("id, display_name, username, location, role, reputation_score")
          .order("created_at", { ascending: true })
      : Promise.resolve({ data: null }),
  ]);

  const lotCountByAuction = new Map<string, number>();
  const maxLotByAuction = new Map<string, number>();
  const activeLots: ActiveLotSummary[] = [];

  for (const row of activeLotsData ?? []) {
    if (row.auction_id) {
      lotCountByAuction.set(
        row.auction_id,
        (lotCountByAuction.get(row.auction_id) ?? 0) + 1
      );
      const prevMax = maxLotByAuction.get(row.auction_id) ?? 0;
      if (row.lot_number > prevMax) {
        maxLotByAuction.set(row.auction_id, row.lot_number);
      }
    }
    if (row.status === "active") {
      activeLots.push({
        id: row.id,
        slug: row.slug,
        lotNumber: row.lot_number,
        auctionId: row.auction_id,
        artistName: row.artist_name,
        title: row.title,
        currentBidEur: row.current_bid_eur,
        startingPriceEur: row.starting_price_eur,
        reservePriceEur: row.reserve_price_eur,
        bidsCount: row.bids_count,
      });
    }
  }

  const allSales: ManagedSale[] = (allAuctionsData ?? []).map((a) => ({
    id: a.id,
    slug: a.slug,
    saleNumber: a.sale_number,
    title: a.title,
    subtitle: a.subtitle,
    themeTag: a.theme_tag,
    status: a.status,
    startsAt: a.starts_at,
    endsAt: a.ends_at,
    lotsCount: lotCountByAuction.get(a.id) ?? 0,
  }));

  const assignableAuctions: CurationAuctionOption[] = allSales
    .filter((s) => s.status === "live" || s.status === "upcoming")
    .sort((a, b) => a.saleNumber - b.saleNumber)
    .map((a) => ({
      id: a.id,
      title: a.title,
      saleNumber: a.saleNumber,
      endsAt: a.endsAt,
      nextLotNumber: (maxLotByAuction.get(a.id) ?? 0) + 1,
    }));

  const pendingLots = (pendingData ?? []) as PendingArtworkRow[];
  const reviewerName =
    profile?.display_name ??
    user.email?.split("@")[0] ??
    "Direction curatoriale";
  const reviewerLocation = profile?.location ?? "Paris";

  const teamMembers: TeamMemberRow[] = (allProfilesData ?? []).map((m) => ({
    id: m.id,
    displayName: m.display_name,
    username: m.username,
    location: m.location,
    role: m.role,
    reputationScore: m.reputation_score,
  }));

  return (
    <div className="mx-auto max-w-6xl space-y-12 px-6 py-12 sm:px-10 sm:py-14">
      <header className="flex flex-wrap items-end justify-between gap-6 border-b border-stone-200 pb-8">
        <div className="space-y-2">
          <p className="font-mono text-[11px] uppercase tracking-[0.2em] text-stone-500">
            Comité éditorial ·{" "}
            {isAdmin ? "Administrateur fondateur" : "Curateur"}
          </p>
          <h1 className="font-serif text-4xl font-medium text-stone-950 sm:text-5xl">
            Salle de curation
          </h1>
          <p className="max-w-2xl text-sm text-stone-600">
            Validez les dépôts en attente, programmez et clôturez vos ventes
            thématiques, et gérez les accréditations curatoriales.
          </p>
        </div>

        <div className="flex items-center gap-3 font-mono text-xs">
          <span className="rounded-full border border-amber-300 bg-amber-50 px-3.5 py-1.5 text-amber-950">
            {pendingLots.length} en attente
          </span>
          <Link
            href="/sell"
            className="border border-stone-300 bg-white px-4 py-1.5 text-stone-800 hover:border-stone-500"
          >
            + Nouveau dépôt
          </Link>
        </div>
      </header>

      {/* Pending queue */}
      <section className="space-y-6">
        {pendingLots.length === 0 ? (
          <div className="border border-stone-200 bg-white p-10 text-center">
            <p className="font-serif text-2xl text-stone-950">
              Aucun dossier en attente pour l&apos;instant
            </p>
            <p className="mt-2 text-sm text-stone-600">
              Dès qu&apos;un collectionneur soumettra une œuvre via{" "}
              <Link href="/sell" className="underline underline-offset-4">
                Proposer une œuvre
              </Link>
              , elle apparaîtra ici pour validation.
            </p>
          </div>
        ) : (
          pendingLots.map((lot) => (
            <CurationReviewCard
              key={lot.id}
              lot={lot}
              auctions={assignableAuctions}
              reviewerId={user.id}
              reviewerName={reviewerName}
            />
          ))
        )}
      </section>

      {/* Thematic Sales Creator & Active Lot Closing */}
      <CurationSalesManager
        sales={allSales}
        activeLots={activeLots}
        curatorId={user.id}
        curatorName={reviewerName}
        curatorLocation={reviewerLocation}
      />

      {/* Team & Curator Promotion (Admin only) */}
      {isAdmin && (
        <CurationTeamManager members={teamMembers} currentAdminId={user.id} />
      )}

      {/* Recent decisions */}
      {(reviewedData ?? []).length > 0 && (
        <section className="space-y-4 border-t border-stone-200 pt-10">
          <h2 className="font-mono text-[11px] uppercase tracking-[0.2em] text-stone-500">
            Dernières décisions du catalogue
          </h2>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {(reviewedData ?? []).map((item) => {
              const badgeClass =
                item.status === "sold"
                  ? "bg-stone-950 text-stone-50"
                  : item.status === "active"
                    ? "bg-emerald-50 text-emerald-900"
                    : item.status === "unsold"
                      ? "bg-stone-100 text-stone-700"
                      : "bg-red-50 text-red-900";
              const badgeLabel =
                item.status === "sold"
                  ? "Adjugé"
                  : item.status === "active"
                    ? "En vente"
                    : item.status === "unsold"
                      ? "Non adjugé"
                      : "Refusé";

              return (
                <Link
                  key={item.id}
                  href={`/artworks/${item.slug}`}
                  className="border border-stone-200 bg-white p-4 transition-colors hover:border-stone-400"
                >
                  <div className="flex items-center justify-between gap-2 font-mono text-[10px]">
                    <span className="text-stone-400">
                      LOT {String(item.lot_number).padStart(2, "0")}
                    </span>
                    <span className={`rounded-full px-2 py-0.5 ${badgeClass}`}>
                      {badgeLabel}
                    </span>
                  </div>
                  <p className="mt-2 font-serif text-lg font-medium text-stone-950">
                    {item.artist_name}
                  </p>
                  <p className="truncate font-serif text-sm italic text-stone-600">
                    {item.title}
                  </p>
                </Link>
              );
            })}
          </div>
        </section>
      )}
    </div>
  );
}

export default function CurationPage() {
  return (
    <Suspense fallback={<CurationSkeleton />}>
      <CurationContent />
    </Suspense>
  );
}
