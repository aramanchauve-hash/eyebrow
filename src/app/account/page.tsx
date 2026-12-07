import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { AccountProfileForm } from "@/components/account-profile-form";
import { formatEuro } from "@/lib/data/catalog";
import { createClient } from "@/lib/supabase/server";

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

async function AccountContent() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login?next=/account");
  }

  const [{ data: profile }, { data: rawBids }] = await Promise.all([
    supabase
      .from("profiles")
      .select("id, display_name, username, location, bio, role, reputation_score")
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
  ]);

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
  const roleLabel = ROLE_LABELS[profile?.role ?? "collector"] ?? "Collectionneur";

  return (
    <div className="mx-auto max-w-5xl space-y-10 px-6 py-12 sm:px-10">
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

        <form action="/auth/signout" method="post">
          <button
            type="submit"
            className="border border-stone-300 bg-white px-4 py-2 text-xs font-medium text-stone-800 transition-colors hover:border-stone-600 hover:text-stone-950"
          >
            Se déconnecter
          </button>
        </form>
      </section>

      <div className="grid items-start gap-8 lg:grid-cols-12">
        <div className="lg:col-span-7">
          <AccountProfileForm
            userId={user.id}
            initialDisplayName={displayName}
            initialUsername={profile?.username ?? ""}
            initialLocation={location ?? ""}
            initialBio={profile?.bio ?? ""}
          />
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
                          className={`rounded-full px-2 py-0.5 font-mono text-[10px] ${
                            isLeading
                              ? "bg-emerald-50 text-emerald-900"
                              : "bg-amber-50 text-amber-900"
                          }`}
                        >
                          {isLeading ? "En tête" : "Surenchéri"}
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

export default function AccountPage() {
  return (
    <Suspense fallback={<AccountSkeleton />}>
      <AccountContent />
    </Suspense>
  );
}
