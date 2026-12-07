"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, useSyncExternalStore } from "react";
import { BuyoutOfferPanel } from "@/components/buyout-offer-panel";
import { formatClosingSchedule, formatEuro } from "@/lib/data/catalog";
import { createClient } from "@/lib/supabase/client";
import type { ArtworkLot, ArtworkStatus, BidEntry } from "@/types/catalog";

interface BidPanelProps {
  artwork: ArtworkLot;
  initialBids: BidEntry[];
  supabaseConfigured: boolean;
}

function formatBidDate(iso: string): string {
  if (iso === "now") return "à l'instant";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return new Intl.DateTimeFormat("fr-FR", {
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "Europe/Paris",
  }).format(date);
}

function computeCountdownText(
  endsAtIso: string | null,
  nowMs: number | null
): string | null {
  if (!endsAtIso || nowMs === null) return null;
  const targetMs = new Date(endsAtIso).getTime();
  if (Number.isNaN(targetMs)) return null;
  const diffMs = targetMs - nowMs;
  if (diffMs <= 0) return "Enchère clôturée";

  const totalMinutes = Math.floor(diffMs / 60000);
  const days = Math.floor(totalMinutes / (60 * 24));
  const hours = Math.floor((totalMinutes % (60 * 24)) / 60);
  const minutes = totalMinutes % 60;

  if (days > 0) {
    return `${days} j ${hours} h restantes`;
  }
  if (hours > 0) {
    return `${hours} h ${minutes} min restantes`;
  }
  return `${minutes} min restantes`;
}

function subscribeThirtySeconds(onStoreChange: () => void) {
  const timer = window.setInterval(onStoreChange, 30000);
  return () => window.clearInterval(timer);
}

function getClientBucketSnapshot(): number {
  return Math.floor(Date.now() / 30000) * 30000;
}

function getServerBucketSnapshot(): null {
  return null;
}

function createFallbackBidId(prefix: string): string {
  return `${prefix}-${Date.now()}`;
}

function computeMinNextBid(
  currentBid: number | null,
  startingPriceEur: number
): number {
  if (currentBid === null) return startingPriceEur;
  return currentBid + Math.max(50, Math.floor(currentBid / 20));
}

export function BidPanel({
  artwork,
  initialBids,
  supabaseConfigured,
}: BidPanelProps) {
  const router = useRouter();
  const [currentBid, setCurrentBid] = useState<number | null>(
    artwork.currentBidEur
  );
  const [bidsCount, setBidsCount] = useState<number>(artwork.bidsCount);
  const [bids, setBids] = useState<BidEntry[]>(initialBids);
  const [endsAt, setEndsAt] = useState<string | null>(artwork.endsAt);
  const [lotStatus, setLotStatus] = useState<ArtworkStatus>(artwork.status);
  const [winningBid, setWinningBid] = useState<number | null>(
    artwork.winningBidEur ?? null
  );
  const [ownerId, setOwnerId] = useState<string | null>(
    artwork.ownerId ?? artwork.winnerId ?? null
  );
  const [openToOffers, setOpenToOffers] = useState<boolean>(
    artwork.openToOffers !== false
  );
  const [lastSalePrice, setLastSalePrice] = useState<number | null>(
    artwork.lastSalePriceEur ?? artwork.winningBidEur ?? null
  );
  const [startingPrice, setStartingPrice] = useState<number>(
    artwork.startingPriceEur
  );
  const [settling, setSettling] = useState(false);

  const [currentUser, setCurrentUser] = useState<{
    id: string;
    email?: string;
  } | null>(null);
  const [authLoaded, setAuthLoaded] = useState(!supabaseConfigured);
  const [realtimeConnected, setRealtimeConnected] = useState(false);

  const nowBucketMs = useSyncExternalStore(
    subscribeThirtySeconds,
    getClientBucketSnapshot,
    getServerBucketSnapshot
  );
  const countdown = computeCountdownText(endsAt, nowBucketMs);

  const baseAmount = currentBid ?? startingPrice;
  const minNextBid = computeMinNextBid(currentBid, startingPrice);

  const [bidInput, setBidInput] = useState<string>(String(minNextBid));
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<{
    kind: "success" | "preview" | "error";
    text: string;
  } | null>(null);

  // Sync authenticated collector session
  useEffect(() => {
    if (!supabaseConfigured) {
      return;
    }

    const supabase = createClient();
    let ignore = false;

    async function loadUser() {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!ignore) {
        setCurrentUser(user ? { id: user.id, email: user.email } : null);
        setAuthLoaded(true);
      }
    }

    loadUser();

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      if (!ignore) {
        const user = session?.user ?? null;
        setCurrentUser(user ? { id: user.id, email: user.email } : null);
        setAuthLoaded(true);
      }
    });

    return () => {
      ignore = true;
      subscription.unsubscribe();
    };
  }, [supabaseConfigured]);

  // Subscribe to live bids & lot updates via Supabase Realtime
  useEffect(() => {
    if (!supabaseConfigured) {
      return;
    }

    const supabase = createClient();
    const channel = supabase
      .channel(`lot-live-${artwork.id}`)
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "bids",
          filter: `artwork_id=eq.${artwork.id}`,
        },
        (payload) => {
          const row = payload.new as {
            id?: string;
            artwork_id?: string;
            bidder_label?: string;
            amount_eur?: number;
            created_at?: string;
          };

          if (!row.id || typeof row.amount_eur !== "number") {
            return;
          }

          const incoming: BidEntry = {
            id: row.id,
            artworkId: row.artwork_id ?? artwork.id,
            bidderLabel: row.bidder_label ?? "Collectionneur",
            amountEur: row.amount_eur,
            createdAt: row.created_at ?? new Date().toISOString(),
          };

          setBids((prev) => {
            if (prev.some((b) => b.id === incoming.id)) {
              return prev;
            }
            const next = [incoming, ...prev];
            next.sort((a, b) => b.amountEur - a.amountEur);
            return next;
          });

          setCurrentBid((prev) =>
            prev === null
              ? incoming.amountEur
              : Math.max(prev, incoming.amountEur)
          );

          const nextMin = computeMinNextBid(
            incoming.amountEur,
            artwork.startingPriceEur
          );
          setBidInput((prevInput) => {
            const numericPrev = Number.parseInt(prevInput, 10);
            if (!Number.isFinite(numericPrev) || numericPrev < nextMin) {
              return String(nextMin);
            }
            return prevInput;
          });
        }
      )
      .on(
        "postgres_changes",
        {
          event: "UPDATE",
          schema: "public",
          table: "artworks",
          filter: `id=eq.${artwork.id}`,
        },
        (payload) => {
          const row = payload.new as {
            current_bid_eur?: number | null;
            bids_count?: number;
            ends_at?: string | null;
            status?: string;
            winner_id?: string | null;
            winning_bid_eur?: number | null;
            owner_id?: string | null;
            open_to_offers?: boolean;
            last_sale_price_eur?: number | null;
            starting_price_eur?: number;
            auction_round?: number;
          };

          if (typeof row.starting_price_eur === "number") {
            setStartingPrice(row.starting_price_eur);
          }

          if (row.current_bid_eur !== undefined) {
            setCurrentBid(row.current_bid_eur);
            const nextMin = computeMinNextBid(
              row.current_bid_eur,
              row.starting_price_eur ?? artwork.startingPriceEur
            );
            setBidInput((prevInput) => {
              const numericPrev = Number.parseInt(prevInput, 10);
              if (!Number.isFinite(numericPrev) || numericPrev < nextMin) {
                return String(nextMin);
              }
              return prevInput;
            });
          }
          if (typeof row.bids_count === "number") {
            setBidsCount(row.bids_count);
            if (row.bids_count === 0) {
              setBids([]);
            }
          }
          if (row.ends_at !== undefined) {
            setEndsAt(row.ends_at);
          }
          if (row.status) {
            setLotStatus(row.status as ArtworkStatus);
          }
          if (row.winner_id !== undefined && row.owner_id === undefined) {
            setOwnerId(row.winner_id);
          }
          if (row.winning_bid_eur !== undefined) {
            setWinningBid(row.winning_bid_eur);
          }
          if (row.owner_id !== undefined) {
            setOwnerId(row.owner_id);
          }
          if (typeof row.open_to_offers === "boolean") {
            setOpenToOffers(row.open_to_offers);
          }
          if (row.last_sale_price_eur !== undefined) {
            setLastSalePrice(row.last_sale_price_eur);
          }
        }
      )
      .subscribe((status) => {
        setRealtimeConnected(status === "SUBSCRIBED");
      });

    return () => {
      setRealtimeConnected(false);
      supabase.removeChannel(channel);
    };
  }, [artwork.id, artwork.startingPriceEur, supabaseConfigured]);

  function applyQuickIncrement(delta: number) {
    const nextValue = baseAmount + delta;
    const adjusted = Math.max(nextValue, minNextBid);
    setBidInput(String(adjusted));
    setFeedback(null);
  }

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    const parsedAmount = Number.parseInt(bidInput.replace(/\s+/g, ""), 10);

    if (!Number.isFinite(parsedAmount) || parsedAmount < minNextBid) {
      setFeedback({
        kind: "error",
        text: `L'enchère minimale est de ${formatEuro(minNextBid)}.`,
      });
      return;
    }

    setSubmitting(true);
    setFeedback(null);

    if (supabaseConfigured) {
      const supabase = createClient();
      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (!user) {
        setFeedback({
          kind: "error",
          text: "Connectez-vous avec votre compte collectionneur pour placer une enchère.",
        });
        setSubmitting(false);
        return;
      }

      const { data, error } = await supabase.rpc("place_bid", {
        p_artwork_id: artwork.id,
        p_amount_eur: parsedAmount,
      });

      if (error) {
        setFeedback({
          kind: "error",
          text: error.message,
        });
        setSubmitting(false);
        return;
      }

      const payload = data as {
        bid_id?: string;
        amount_eur?: number;
        bidder_label?: string;
        bids_count?: number;
        ends_at?: string | null;
      };

      const finalAmount = payload.amount_eur ?? parsedAmount;
      const newBidId = payload.bid_id ?? createFallbackBidId("bid");

      setCurrentBid(finalAmount);
      if (typeof payload.bids_count === "number") {
        setBidsCount(payload.bids_count);
      }
      if (payload.ends_at) {
        setEndsAt(payload.ends_at);
      }

      setBids((prev) => {
        if (prev.some((b) => b.id === newBidId)) {
          return prev;
        }
        const next = [
          {
            id: newBidId,
            artworkId: artwork.id,
            bidderLabel: payload.bidder_label ?? "Vous",
            amountEur: finalAmount,
            createdAt: "now",
          },
          ...prev,
        ];
        next.sort((a, b) => b.amountEur - a.amountEur);
        return next;
      });

      const nextMin = computeMinNextBid(finalAmount, artwork.startingPriceEur);
      setBidInput(String(nextMin));
      setFeedback({
        kind: "success",
        text: `Enchère enregistrée à ${formatEuro(finalAmount)}.`,
      });
      setSubmitting(false);
      return;
    }

    // Local preview simulation when Supabase env vars aren't configured
    setCurrentBid(parsedAmount);
    setBidsCount((prev) => prev + 1);
    setBids((prev) => [
      {
        id: createFallbackBidId("preview"),
        artworkId: artwork.id,
        bidderLabel: "Vous (mode aperçu)",
        amountEur: parsedAmount,
        createdAt: "now",
      },
      ...prev,
    ]);

    const nextMin = computeMinNextBid(parsedAmount, artwork.startingPriceEur);
    setBidInput(String(nextMin));
    setFeedback({
      kind: "preview",
      text: `Simulation locale à ${formatEuro(parsedAmount)}. Reliez votre projet Supabase pour enregistrer les enchères en direct.`,
    });
    setSubmitting(false);
  }

  async function handleSettleExpiredLot() {
    if (!supabaseConfigured) return;
    setSettling(true);
    setFeedback(null);

    const supabase = createClient();
    const { data, error } = await supabase.rpc("settle_artwork_lot", {
      p_artwork_id: artwork.id,
      p_force_by_curator: false,
    });

    if (error) {
      setFeedback({ kind: "error", text: error.message });
      setSettling(false);
      return;
    }

    const res = data as {
      status?: ArtworkStatus;
      winner_id?: string | null;
      owner_id?: string | null;
      winning_bid_eur?: number | null;
    };
    if (res.status) setLotStatus(res.status);
    if (res.owner_id !== undefined || res.winner_id !== undefined) {
      setOwnerId(res.owner_id ?? res.winner_id ?? null);
    }
    if (res.winning_bid_eur !== undefined) {
      setWinningBid(res.winning_bid_eur);
      setLastSalePrice(res.winning_bid_eur);
    }
    if (res.status === "sold") {
      setOpenToOffers(true);
    }
    setSettling(false);
  }

  const reserveReached =
    artwork.reservePriceEur !== null &&
    currentBid !== null &&
    currentBid >= artwork.reservePriceEur;

  const isOwnLot =
    Boolean(currentUser?.id) &&
    Boolean(artwork.sellerId) &&
    currentUser?.id === artwork.sellerId;

  const isClosed = lotStatus === "sold" || lotStatus === "unsold";
  const isExpiredAndActive =
    lotStatus === "active" && countdown === "Enchère clôturée";

  const loginRedirectHref = `/login?next=${encodeURIComponent(
    `/artworks/${artwork.slug}`
  )}`;

  return (
    <aside className="space-y-6 border border-stone-200 bg-white p-6 shadow-xs lg:sticky lg:top-8">
      {/* Status & Countdown */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-stone-100 pb-4">
        <span
          className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 font-mono text-[10px] uppercase tracking-wider ${
            lotStatus === "sold"
              ? "bg-stone-950 text-stone-50"
              : lotStatus === "unsold"
                ? "bg-stone-100 text-stone-700"
                : "bg-emerald-50 text-emerald-900"
          }`}
        >
          <span
            className={`h-1.5 w-1.5 rounded-full ${
              lotStatus === "sold"
                ? "bg-amber-400"
                : lotStatus === "unsold"
                  ? "bg-stone-400"
                  : `bg-emerald-600 ${realtimeConnected ? "animate-pulse" : ""}`
            }`}
          />
          Pièce {String(artwork.lotNumber).padStart(2, "0")} ·{" "}
          {lotStatus === "sold"
            ? "En collection"
            : lotStatus === "unsold"
              ? "Non cédé"
              : realtimeConnected
                ? "En direct"
                : "Enchères ouvertes"}
        </span>
        <span className="font-mono text-[11px] text-stone-600">
          {lotStatus === "sold"
            ? openToOffers
              ? "Ouvert aux offres"
              : "Hors marché"
            : isClosed
              ? "Vente clôturée"
              : (countdown ?? formatClosingSchedule(endsAt))}
        </span>
      </div>

      {/* Price & Estimate */}
      {lotStatus !== "sold" && (
        <div className="space-y-4">
          <div className="flex items-baseline justify-between gap-4">
            <div>
              <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-stone-400">
                {currentBid !== null ? "Enchère actuelle" : "Prix de départ"}
              </p>
              <p className="mt-1 font-serif text-4xl font-medium tracking-tight text-stone-950">
                {formatEuro(baseAmount)}
              </p>
            </div>
            <div className="text-right">
              <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-stone-400">
                Estimation
              </p>
              <p className="mt-1 font-mono text-xs text-stone-700">
                {formatEuro(artwork.estimateLowEur)} –{" "}
                {formatEuro(artwork.estimateHighEur)}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 bg-stone-50 px-3 py-2 text-xs text-stone-600">
            <span>
              {bidsCount} enchère{bidsCount > 1 ? "s" : ""} enregistrée
              {bidsCount > 1 ? "s" : ""}
            </span>
            <span className="font-mono text-[11px] text-stone-700">
              {reserveReached
                ? "Prix de réserve atteint"
                : "Prix de réserve non encore atteint"}
            </span>
          </div>
        </div>
      )}

      {/* Bidding or Post-Sale Buyout area */}
      {lotStatus === "sold" ? (
        <BuyoutOfferPanel
          artwork={{
            ...artwork,
            ownerId,
            openToOffers,
            lastSalePriceEur: lastSalePrice,
          }}
          currentUserId={currentUser?.id ?? null}
          lastSalePriceEur={lastSalePrice ?? winningBid}
          supabaseConfigured={supabaseConfigured}
          onArtworkMutated={async () => {
            router.refresh();
          }}
        />
      ) : lotStatus === "unsold" ? (
        <div className="border border-stone-200 bg-stone-50 p-4 text-xs leading-relaxed text-stone-700">
          Enchère clôturée — Prix de réserve non atteint.
        </div>
      ) : isExpiredAndActive ? (
        <div className="space-y-3 border-t border-stone-100 pt-4">
          <p className="text-xs leading-relaxed text-stone-600">
            L&apos;heure de clôture de ce lot est atteinte.
          </p>
          {supabaseConfigured && currentUser && (
            <button
              type="button"
              disabled={settling}
              onClick={handleSettleExpiredLot}
              className="w-full bg-stone-950 px-5 py-2.5 text-xs font-medium text-stone-50 transition-colors hover:bg-stone-800 disabled:opacity-50"
            >
              {settling
                ? "Calcul de l'adjudication..."
                : "Actualiser le résultat de clôture"}
            </button>
          )}
        </div>
      ) : supabaseConfigured && authLoaded && !currentUser ? (
        <div className="space-y-3 border-t border-stone-100 pt-4">
          <p className="font-serif text-lg text-stone-950">
            Connectez-vous pour enchérir en direct sur ce lot
          </p>
          <p className="text-xs leading-relaxed text-stone-600">
            Chaque enchère est horodatée en base et signée de façon anonyme
            par votre ville (ex.{" "}
            <span className="font-mono text-stone-800">
              Collectionneur · Paris
            </span>
            ).
          </p>
          <Link
            href={loginRedirectHref}
            className="block w-full bg-stone-950 px-5 py-3 text-center text-sm font-medium text-stone-50 transition-colors hover:bg-stone-800"
          >
            Se connecter ou créer un compte →
          </Link>
        </div>
      ) : isOwnLot ? (
        <div className="border border-stone-200 bg-stone-50 p-4 text-xs leading-relaxed text-stone-700">
          Vous êtes le collectionneur cédant de ce lot : vous ne pouvez pas
          enchérir sur votre propre œuvre.
        </div>
      ) : (
        <form
          onSubmit={handleSubmit}
          className="space-y-4 border-t border-stone-100 pt-4"
        >
          <div className="space-y-2">
            <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-stone-500">
              Paliers rapides
            </p>
            <div className="grid grid-cols-3 gap-2">
              {[100, 250, 500].map((delta) => (
                <button
                  key={delta}
                  type="button"
                  onClick={() => applyQuickIncrement(delta)}
                  className="border border-stone-300 bg-stone-50 py-2 font-mono text-xs text-stone-800 transition-colors hover:border-stone-500 hover:bg-white"
                >
                  +{delta} €
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="bid-amount"
              className="flex items-center justify-between font-mono text-[10px] uppercase tracking-[0.18em] text-stone-500"
            >
              <span>Votre offre (EUR)</span>
              <span>Min. {formatEuro(minNextBid)}</span>
            </label>
            <div className="flex gap-2">
              <input
                id="bid-amount"
                type="number"
                min={minNextBid}
                step={50}
                value={bidInput}
                onChange={(e) => setBidInput(e.target.value)}
                className="w-full border border-stone-300 bg-white px-3 py-2.5 font-mono text-sm text-stone-950 focus:border-stone-700 focus:outline-none"
              />
              <button
                type="submit"
                disabled={submitting || (supabaseConfigured && !authLoaded)}
                className="shrink-0 bg-stone-950 px-5 py-2.5 text-sm font-medium text-stone-50 transition-colors hover:bg-stone-800 disabled:opacity-50"
              >
                {submitting ? "Envoi..." : "Enchérir"}
              </button>
            </div>
          </div>

          {feedback && (
            <div
              className={`border px-3 py-2.5 text-xs leading-relaxed ${
                feedback.kind === "error"
                  ? "border-red-200 bg-red-50 text-red-900"
                  : feedback.kind === "success"
                    ? "border-emerald-200 bg-emerald-50 text-emerald-900"
                    : "border-amber-200 bg-amber-50/80 text-stone-800"
              }`}
            >
              <p>{feedback.text}</p>
              {feedback.kind === "preview" && !supabaseConfigured && (
                <Link
                  href="/setup"
                  className="mt-1 inline-block font-mono text-[11px] underline underline-offset-4"
                >
                  Configurer Supabase →
                </Link>
              )}
            </div>
          )}

          <p className="text-[11px] leading-relaxed text-stone-500">
            Protection anti-sniping : toute enchère posée dans les 2 dernières
            minutes prolonge automatiquement la clôture de 2 minutes.{" "}
            {formatClosingSchedule(endsAt)}.
          </p>
        </form>
      )}

      {/* Bid History */}
      <div className="space-y-3 border-t border-stone-100 pt-4">
        <div className="flex items-center justify-between gap-2">
          <h3 className="font-mono text-[10px] uppercase tracking-[0.18em] text-stone-500">
            Historique des enchères
          </h3>
          {realtimeConnected && (
            <span className="font-mono text-[10px] text-emerald-700">
              Temps réel actif
            </span>
          )}
        </div>

        {bids.length === 0 ? (
          <p className="text-xs italic text-stone-500">
            Aucune enchère posée pour l&apos;instant — soyez le premier
            collectionneur à ouvrir le bal.
          </p>
        ) : (
          <ul className="max-h-56 divide-y divide-stone-100 overflow-y-auto pr-1 text-xs">
            {bids.map((bid, index) => (
              <li
                key={bid.id}
                className="flex items-center justify-between gap-3 py-2"
              >
                <div>
                  <p
                    className={
                      index === 0
                        ? "font-medium text-stone-950"
                        : "text-stone-700"
                    }
                  >
                    {bid.bidderLabel}
                  </p>
                  <p className="font-mono text-[10px] text-stone-400">
                    {formatBidDate(bid.createdAt)}
                  </p>
                </div>
                <span
                  className={
                    index === 0
                      ? "font-mono text-sm font-medium text-stone-950"
                      : "font-mono text-xs text-stone-600"
                  }
                >
                  {formatEuro(bid.amountEur)}
                </span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </aside>
  );
}
