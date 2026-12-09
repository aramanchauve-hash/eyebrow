import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import {
  CurationReviewCard,
  type PendingArtworkRow,
} from "@/components/curation-review-card";
import {
  CurationSalesManager,
  type ActiveLotSummary,
} from "@/components/curation-sales-manager";
import {
  CurationTeamManager,
  type TeamMemberRow,
} from "@/components/curation-team-manager";
import { createClient } from "@/lib/supabase/server";
import { SupabaseRequiredPage } from "@/components/supabase-required-notice";
import { translateDatabaseMessage } from "@/lib/system-labels";

async function getActiveLots(supabase: NonNullable<Awaited<ReturnType<typeof createClient>>>) {
  const result = await supabase
    .from("artworks")
    .select("id, slug, artist_name, title, current_bid_eur, starting_price_eur, reserve_price_eur, bids_count, status, ends_at, opened_at")
    .eq("status", "active")
    .order("ends_at", { ascending: true });

  const missingTimingColumn = result.error
    && ["42703", "PGRST204"].includes(result.error.code)
    && /opened_at/.test(`${result.error.message} ${result.error.details ?? ""}`);
  if (missingTimingColumn) {
    const legacy = await supabase
      .from("artworks")
      .select("id, slug, artist_name, title, current_bid_eur, starting_price_eur, reserve_price_eur, bids_count, status, ends_at")
      .eq("status", "active")
      .order("ends_at", { ascending: true });
    return {
      data: legacy.data?.map((row) => ({ ...row, opened_at: null })) ?? null,
      error: legacy.error,
      timingMigrationRequired: true,
    };
  }
  return { ...result, timingMigrationRequired: false };
}

function CurationSkeleton() {
  return (
    <div className="mx-auto max-w-6xl space-y-8 px-6 py-12 sm:px-10">
      <div className="h-12 w-1/2 animate-pulse bg-stone-200" />
      <div className="h-96 animate-pulse border border-stone-200 bg-white" />
    </div>
  );
}

async function CurationContent() {
  const supabase = await createClient();
  if (!supabase) {
    return (
      <SupabaseRequiredPage
        eyebrow="Editorial team"
        title="Curation dashboard"
        description="Review individual submissions, open seven-day auctions and manage curator accreditation."
        feature="The curation dashboard"
      />
    );
  }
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
            Community curation · Phase 2
          </p>
          <h1 className="font-serif text-4xl font-medium text-stone-950">
            Curator accreditation
          </h1>
          <p className="text-sm leading-relaxed text-stone-600">
            The curation dashboard is reserved for founding curators and
            collectors accredited for the quality of their submissions and
            their reputation.
          </p>
        </div>

        <section className="space-y-4 border border-stone-200 bg-white p-6">
          <div className="flex items-baseline justify-between gap-4">
            <span className="font-mono text-xs uppercase tracking-wider text-stone-500">
              Your reputation score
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
            Each piece you submit that is accepted for sale earns you{" "}
            <strong>+10 points</strong>, with another +5 points for a completed
            sale. At 50 points, you become eligible to be a community curator.
          </p>
          <div className="flex flex-wrap gap-4 pt-2">
            <Link
              href="/sell"
              className="bg-stone-950 px-5 py-2.5 text-xs font-medium text-stone-50 hover:bg-stone-800"
            >
              Submit a piece →
            </Link>
            <Link
              href="/account"
              className="border border-stone-300 bg-white px-4 py-2.5 text-xs text-stone-800 hover:border-stone-500"
            >
              Back to my account
            </Link>
          </div>
        </section>
      </div>
    );
  }

  const [
    { data: pendingData },
    { data: reviewedData },
    { data: activeLotsData, error: activeLotsError, timingMigrationRequired },
    { data: allProfilesData },
  ] = await Promise.all([
    supabase
      .from("artworks")
      .select(
        "id, slug, lot_number, seller_label, seller_location, artist_name, artist_dates, title, year_created, origin_country, school_movement, medium, dimensions, condition_report, provenance, curator_note, visual_palette, image_urls, estimate_low_eur, estimate_high_eur, starting_price_eur, reserve_price_eur, created_at"
      )
      .eq("status", "pending_curation")
      .order("created_at", { ascending: true }),
    supabase
      .from("artworks")
      .select("id, slug, artist_name, title, status, lot_number, created_at")
      .in("status", ["active", "sold", "unsold", "rejected"])
      .order("created_at", { ascending: false })
      .limit(8),
    getActiveLots(supabase),
    isAdmin
      ? supabase
          .from("profiles")
          .select("id, display_name, username, location, role, reputation_score")
          .order("created_at", { ascending: true })
      : Promise.resolve({ data: null }),
  ]);

  const activeLots: ActiveLotSummary[] = (activeLotsData ?? [])
    .map((row) => ({
      id: row.id,
      slug: row.slug,
      artistName: row.artist_name,
      title: row.title,
      currentBidEur: row.current_bid_eur,
      startingPriceEur: row.starting_price_eur,
      reservePriceEur: row.reserve_price_eur,
      bidsCount: row.bids_count,
      endsAt: row.ends_at,
      openedAt: row.opened_at,
    }));

  const pendingLots = (pendingData ?? []) as PendingArtworkRow[];
  const reviewerName =
    profile?.display_name ??
    user.email?.split("@")[0] ??
    "Curatorial team";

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
            Editorial team ·{" "}
            {isAdmin ? "Founding administrator" : "Curator"}
          </p>
          <h1 className="font-serif text-4xl font-medium text-stone-950 sm:text-5xl">
            Curation dashboard
          </h1>
          <p className="max-w-2xl text-sm text-stone-600">
            Review each piece and open its individual seven-day auction.
            Manage curator accreditation.
          </p>
        </div>

        <div className="flex items-center gap-3 font-mono text-xs">
          <span className="rounded-full border border-amber-300 bg-amber-50 px-3.5 py-1.5 text-amber-950">
            {pendingLots.length} pending
          </span>
          <Link
            href="/sell"
            className="border border-stone-300 bg-white px-4 py-1.5 text-stone-800 hover:border-stone-500"
          >
            + New submission
          </Link>
        </div>
      </header>

      {/* Pending queue */}
      <section className="space-y-6">
        {pendingLots.length === 0 ? (
          <div className="border border-stone-200 bg-white p-10 text-center">
            <p className="font-serif text-2xl text-stone-950">
              No submissions awaiting review
            </p>
            <p className="mt-2 text-sm text-stone-600">
              New pieces submitted through{" "}
              <Link href="/sell" className="underline underline-offset-4">
                Submit a piece
              </Link>{" "}
              will appear here for review.
            </p>
          </div>
        ) : (
          pendingLots.map((lot) => (
            <CurationReviewCard
              key={lot.id}
              lot={lot}
              reviewerId={user.id}
              reviewerName={reviewerName}
            />
          ))
        )}
      </section>

      {timingMigrationRequired && (
        <p role="status" className="border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-stone-700">
          Existing auctions are shown with their original closing rules. Apply
          migration 0018 before opening a new seven-day auction.
        </p>
      )}
      {activeLotsError && (
        <p role="alert" className="border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-900">
          Unable to load active lots. {translateDatabaseMessage(activeLotsError.message)}
        </p>
      )}
      <CurationSalesManager activeLots={activeLots} />

      {/* Team & Curator Promotion (Admin only) */}
      {isAdmin && (
        <CurationTeamManager members={teamMembers} currentAdminId={user.id} />
      )}

      {/* Recent decisions */}
      {(reviewedData ?? []).length > 0 && (
        <section className="space-y-4 border-t border-stone-200 pt-10">
          <h2 className="font-mono text-[11px] uppercase tracking-[0.2em] text-stone-500">
            Recent catalogue decisions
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
                  ? "Sold"
                  : item.status === "active"
                    ? "Auction opened"
                    : item.status === "unsold"
                      ? "Unsold"
                      : "Rejected";

              return (
                <Link
                  key={item.id}
                  href={`/artworks/${item.slug}`}
                  className="border border-stone-200 bg-white p-4 transition-colors hover:border-stone-400"
                >
                  <div className="flex items-center justify-between gap-2 font-mono text-[10px]">
                    <span className="text-stone-400">
                      INDIVIDUAL LOT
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
