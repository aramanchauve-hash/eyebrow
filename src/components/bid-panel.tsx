"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { BuyoutOfferPanel } from "@/components/buyout-offer-panel";
import { useEffect, useId, useState } from "react";
import { formatClosingSchedule, formatEuro } from "@/lib/data/catalog";
import { createClient } from "@/lib/supabase/client";
import { translateDatabaseMessage, translateSystemLabel } from "@/lib/system-labels";
import { isLotAwaitingResult } from "@/lib/lot-expiry";
import { useClock } from "@/lib/use-clock";
import type { ArtworkLot, BidEntry } from "@/types/catalog";

interface BidPanelProps {
  artwork: ArtworkLot;
  initialBids: BidEntry[];
  auctionWinnerId?: string | null;
  auctionHammerEur?: number | null;
  resold: boolean;
  supabaseConfigured: boolean;
}

function formatBidDate(iso: string): string {
  if (iso === "now") return "just now";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return new Intl.DateTimeFormat("en-GB", {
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
  if (diffMs <= 0) return "Bidding closed";

  const totalMinutes = Math.floor(diffMs / 60000);
  const days = Math.floor(totalMinutes / (60 * 24));
  const hours = Math.floor((totalMinutes % (60 * 24)) / 60);
  const minutes = totalMinutes % 60;

  if (days > 0) {
    return `${days}d ${hours}h left`;
  }
  if (hours > 0) {
    return `${hours}h ${minutes}m left`;
  }
  return `${minutes}m left`;
}

function hasClosedAtSubmission(endsAt: string | null): boolean {
  return isLotAwaitingResult({ status: "active", endsAt }, Date.now());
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
  auctionWinnerId,
  auctionHammerEur,
  resold,
  supabaseConfigured,
}: BidPanelProps) {
  const router = useRouter();
  const auctionRound = artwork.auctionRound ?? 1;
  const bidAmountId = useId();
  const [currentBid, setCurrentBid] = useState<number | null>(
    artwork.currentBidEur
  );
  const [bidsCount, setBidsCount] = useState<number>(artwork.bidsCount);
  const [bids, setBids] = useState<BidEntry[]>(() =>
    initialBids.filter((bid) => bid.artworkId === artwork.id && (bid.auctionRound ?? 1) === auctionRound)
  );
  const [endsAt, setEndsAt] = useState<string | null>(artwork.endsAt);
  const [openedAt, setOpenedAt] = useState<string | null>(artwork.openedAt ?? null);
  const lotStatus = artwork.status;
  const [changingRound, setChangingRound] = useState(false);
  const [settling, setSettling] = useState(false);

  const [currentUser, setCurrentUser] = useState<{
    id: string;
    email?: string;
  } | null>(null);
  const [authLoaded, setAuthLoaded] = useState(!supabaseConfigured);
  const [realtimeConnected, setRealtimeConnected] = useState(false);

  const nowMs = useClock();
  const countdown = computeCountdownText(endsAt, nowMs);

  const baseAmount = currentBid ?? artwork.startingPriceEur;
  const minNextBid = computeMinNextBid(currentBid, artwork.startingPriceEur);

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
    let active = true;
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
            auction_round?: number;
            bidder_label?: string;
            amount_eur?: number;
            created_at?: string;
          };

          if (!active || row.artwork_id !== artwork.id || (row.auction_round ?? 1) !== auctionRound || !row.id || typeof row.amount_eur !== "number") {
            return;
          }

          const incoming: BidEntry = {
            id: row.id,
            artworkId: row.artwork_id,
            auctionRound,
            bidderLabel: translateSystemLabel(row.bidder_label ?? "Collector"),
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
            id?: string;
            current_bid_eur?: number | null;
            bids_count?: number;
            ends_at?: string | null;
            opened_at?: string | null;
            status?: string;
            owner_id?: string | null;
            open_to_offers?: boolean;
            auction_round?: number;
          };

          if (!active || row.id !== artwork.id) return;
          const incomingRound = row.auction_round ?? auctionRound;
          if (incomingRound < auctionRound) return;
          if (incomingRound > auctionRound || (row.status && row.status !== artwork.status)) {
            setChangingRound(true);
            router.refresh();
            return;
          }
          if ((row.owner_id !== undefined && row.owner_id !== artwork.ownerId) ||
              (row.open_to_offers !== undefined && row.open_to_offers !== artwork.openToOffers)) {
            router.refresh();
          }

          if (typeof row.current_bid_eur === "number") {
            setCurrentBid(row.current_bid_eur);
            const nextMin = computeMinNextBid(
              row.current_bid_eur,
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
          if (typeof row.bids_count === "number") {
            setBidsCount(row.bids_count);
          }
          if (row.ends_at !== undefined) {
            setEndsAt(row.ends_at);
          }
          if (row.opened_at !== undefined) {
            setOpenedAt(row.opened_at);
          }
        }
      )
      .subscribe((status) => {
        if (active) setRealtimeConnected(status === "SUBSCRIBED");
      });

    return () => {
      active = false;
      setRealtimeConnected(false);
      supabase.removeChannel(channel);
    };
  }, [artwork.id, artwork.startingPriceEur, artwork.status, artwork.ownerId, artwork.openToOffers, auctionRound, router, supabaseConfigured]);

  function applyQuickIncrement(delta: number) {
    const nextValue = baseAmount + delta;
    const adjusted = Math.max(nextValue, minNextBid);
    setBidInput(String(adjusted));
    setFeedback(null);
  }

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();

    if (lotStatus !== "active") {
      setFeedback({
        kind: "error",
        text: "Bidding is not open for this lot.",
      });
      return;
    }

    if (hasClosedAtSubmission(endsAt)) {
      setFeedback({
        kind: "error",
        text: "Bidding has closed for this lot.",
      });
      return;
    }

    const parsedAmount = Number.parseInt(bidInput.replace(/\s+/g, ""), 10);

    if (!Number.isFinite(parsedAmount) || parsedAmount < minNextBid) {
      setFeedback({
        kind: "error",
        text: `The minimum bid is ${formatEuro(minNextBid)}.`,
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
          text: "Sign in to your account to place a bid.",
        });
        setSubmitting(false);
        return;
      }

      const bid = { p_artwork_id: artwork.id, p_amount_eur: parsedAmount };
      const { data, error } = artwork.openedAt === undefined
        ? await supabase.rpc("place_bid", bid)
        : await supabase.rpc("place_bid", { ...bid, p_expected_round: auctionRound });

      if (error) {
        setFeedback({
          kind: "error",
          text: error.code === "PGRST202"
            ? "Bidding is temporarily unavailable. Please try again later."
            : translateDatabaseMessage(error.message),
        });
        setSubmitting(false);
        return;
      }

      const payload = data as {
        bid_id?: string;
        amount_eur?: number;
        bidder_label?: string;
        bids_count?: number;
        auction_round?: number;
        ends_at?: string | null;
      };

      if (payload.auction_round !== undefined && payload.auction_round !== auctionRound) {
        setChangingRound(true);
        router.refresh();
        setSubmitting(false);
        return;
      }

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
            auctionRound,
            bidderLabel: translateSystemLabel(payload.bidder_label ?? "You"),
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
        text: `Your bid of ${formatEuro(finalAmount)} has been placed.`,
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
        auctionRound,
        bidderLabel: "You (preview)",
        amountEur: parsedAmount,
        createdAt: "now",
      },
      ...prev,
    ]);

    const nextMin = computeMinNextBid(parsedAmount, artwork.startingPriceEur);
    setBidInput(String(nextMin));
    setFeedback({
      kind: "preview",
      text: `Preview bid of ${formatEuro(parsedAmount)}. Connect Supabase to place live bids.`,
    });
    setSubmitting(false);
  }

  async function handleSettleExpiredLot() {
    if (!supabaseConfigured) return;
    setSettling(true);
    setFeedback(null);

    const supabase = createClient();
    const { error } = await supabase.rpc("settle_artwork_lot", {
      p_artwork_id: artwork.id,
      p_force_by_curator: false,
    });

    if (error) {
      setFeedback({ kind: "error", text: translateDatabaseMessage(error.message) });
      setSettling(false);
      return;
    }

    setChangingRound(true);
    router.refresh();
    setSettling(false);
  }

  const reserveReached =
    artwork.reservePriceEur !== null &&
    currentBid !== null &&
    currentBid >= artwork.reservePriceEur;

  const isOwnLot =
    Boolean(currentUser?.id) &&
    (currentUser?.id === artwork.sellerId || currentUser?.id === artwork.ownerId);

  const isClosed = lotStatus === "sold" || lotStatus === "unsold";
  const isPreparing = lotStatus === "approved";
  const isCheckingDeadline = lotStatus === "active" && nowMs === null
    && endsAt !== null && Number.isFinite(Date.parse(endsAt));
  const isExpiredAndActive = isLotAwaitingResult({ status: lotStatus, endsAt }, nowMs);

  const soldPrice = auctionHammerEur ?? artwork.lastSalePriceEur ?? artwork.winningBidEur ?? baseAmount;
  if (changingRound) {
    return <aside role="status" className="border border-stone-200 bg-white p-6 text-sm">Updating this lot…</aside>;
  }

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
                : isCheckingDeadline
                  ? "bg-stone-100 text-stone-700"
                  : isPreparing || isExpiredAndActive
                    ? "bg-amber-50 text-amber-900"
                    : "bg-emerald-50 text-emerald-900"
          }`}
        >
          <span
            className={`h-1.5 w-1.5 rounded-full ${
              lotStatus === "sold"
                ? "bg-amber-400"
                : lotStatus === "unsold"
                  ? "bg-stone-400"
                  : isCheckingDeadline
                    ? "bg-stone-400"
                    : isPreparing || isExpiredAndActive
                      ? "bg-amber-500"
                      : `bg-emerald-600 ${realtimeConnected ? "animate-pulse" : ""}`
            }`}
          />
          Lot {String(artwork.lotNumber).padStart(2, "0")} ·{" "}
          {lotStatus === "sold"
            ? "Sold"
            : lotStatus === "unsold"
              ? "Unsold"
              : isPreparing
                ? "Coming soon"
                : isCheckingDeadline
                  ? "Auction lot"
                  : isExpiredAndActive
                    ? "Awaiting result"
                    : realtimeConnected
                      ? "Live"
                      : "Bidding open"}
        </span>
        <span className="font-mono text-[11px] text-stone-600">
          {isClosed
            ? "Bidding closed"
            : isPreparing
              ? "Opening date to be confirmed"
              : (countdown ?? formatClosingSchedule(endsAt))}
        </span>
      </div>

      {/* Price & Estimate */}
      <div className="space-y-4">
        <div className="flex items-baseline justify-between gap-4">
          <div>
            <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-stone-400">
              {lotStatus === "sold"
                ? (resold && auctionHammerEur == null ? "Last sale price" : "Hammer price")
                : isPreparing
                  ? "Indicative starting bid"
                  : currentBid !== null
                    ? "Current bid"
                    : "Starting bid"}
            </p>
            <p className="mt-1 font-serif text-4xl font-medium tracking-tight text-stone-950">
              {formatEuro(
                lotStatus === "sold" ? soldPrice : baseAmount
              )}
            </p>
          </div>
          <div className="text-right">
            <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-stone-400">
              {isPreparing ? "Indicative estimate" : "Estimate"}
            </p>
            <p className="mt-1 font-mono text-xs text-stone-700">
              {formatEuro(artwork.estimateLowEur)} –{" "}
              {formatEuro(artwork.estimateHighEur)}
            </p>
          </div>
        </div>

        {!isPreparing && (
          <div className="flex flex-wrap items-center justify-between gap-2 bg-stone-50 px-3 py-2 text-xs text-stone-600">
            <span>
              {bidsCount} bid{bidsCount === 1 ? "" : "s"} placed
            </span>
            <span className="font-mono text-[11px] text-stone-700">
              {artwork.reservePriceEur === null
                ? "No reserve"
                : reserveReached
                  ? "Reserve met"
                  : "Reserve not met"}
            </span>
          </div>
        )}
      </div>

      {lotStatus === "active" && (
        <div className="space-y-2 border-y border-stone-100 py-4 text-xs leading-relaxed text-stone-600">
          <p className="font-medium text-stone-900">
            {openedAt ? "Fixed seven-day auction" : "Auction timing"}
          </p>
          <p>
            {openedAt
              ? "This auction closes exactly seven days after it opened."
              : "A bid placed in the final 2 minutes resets the remaining time to 2 minutes."}
          </p>
          <p className="font-mono text-[11px]">{formatClosingSchedule(endsAt)}</p>
        </div>
      )}

      {lotStatus === "active" && !isCheckingDeadline && !isExpiredAndActive && (
        <p className="text-sm leading-relaxed text-stone-700">
          If you win a live auction, we’ll ship your lot via UPS.
        </p>
      )}

      {/* Bidding action area */}
      {isPreparing ? (
        <div className="border border-amber-200 bg-amber-50/60 p-4 text-xs leading-relaxed text-stone-700">
          This lot is being prepared for auction. Prices are a guide and bidding
          has not opened yet. Once this lot opens, bidding will run for exactly
          seven days.
        </div>
      ) : lotStatus === "sold" ? (
        <div className="space-y-3 border-t border-stone-100 pt-4">
          {(!resold || auctionHammerEur != null) && (
            <p className="text-sm text-stone-700">Sold at auction for {formatEuro(soldPrice)}.</p>
          )}
          {!resold && currentUser?.id && auctionWinnerId === currentUser.id && (
            <div className="space-y-2 border border-emerald-200 bg-emerald-50 p-4 text-xs leading-relaxed text-emerald-950">
              <p className="font-medium">
                Congratulations — you won this lot!
              </p>
              <p>
                We’ll ship your lot to you via UPS.
              </p>
              <Link
                href="/account"
                className="inline-block font-mono text-[11px] font-medium underline underline-offset-4"
              >
                View won lots →
              </Link>
            </div>
          )}
          {supabaseConfigured && artwork.ownerId && (
            <BuyoutOfferPanel
              key={currentUser?.id ?? "guest"}
              artwork={artwork}
              currentUserId={currentUser?.id ?? null}
              lastSalePriceEur={artwork.lastSalePriceEur ?? auctionHammerEur ?? null}
              supabaseConfigured={supabaseConfigured}
            />
          )}
        </div>
      ) : lotStatus === "unsold" ? (
        <div className="border border-stone-200 bg-stone-50 p-4 text-xs leading-relaxed text-stone-700">
          Bidding closed — Lot unsold.
        </div>
      ) : isCheckingDeadline ? (
        <p role="status" className="border-t border-stone-100 pt-4 text-xs text-stone-600">
          Checking auction status…
        </p>
      ) : isExpiredAndActive ? (
        <div className="space-y-3 border-t border-stone-100 pt-4">
          <p className="text-xs leading-relaxed text-stone-600">
            Bidding on this lot has closed.
          </p>
          {supabaseConfigured && currentUser && (
            <button
              type="button"
              disabled={settling}
              onClick={handleSettleExpiredLot}
              className="w-full bg-stone-950 px-5 py-2.5 text-xs font-medium text-stone-50 transition-colors hover:bg-stone-800 disabled:opacity-50"
            >
              {settling
                ? "Calculating the result…"
                : "Refresh the auction result"}
            </button>
          )}
        </div>
      ) : supabaseConfigured && authLoaded && !currentUser ? (
        <div className="space-y-3 border-t border-stone-100 pt-4">
          <p className="font-serif text-lg text-stone-950">
            Sign in to bid live on this lot
          </p>
          <p className="text-xs leading-relaxed text-stone-600">
            Each bid is timestamped and displayed using your city rather than your
            name (for example,{" "}
            <span className="font-mono text-stone-800">
              Collector · Paris
            </span>
            ).
          </p>
          <Link
            href={loginRedirectHref}
            className="block w-full bg-stone-950 px-5 py-3 text-center text-sm font-medium text-stone-50 transition-colors hover:bg-stone-800"
          >
            Sign in or create an account →
          </Link>
        </div>
      ) : isOwnLot ? (
        <div className="border border-stone-200 bg-stone-50 p-4 text-xs leading-relaxed text-stone-700">
          You are the seller of this lot and cannot bid on it.
        </div>
      ) : (
        <form
          onSubmit={handleSubmit}
          className="space-y-4 border-t border-stone-100 pt-4"
        >
          <div className="space-y-2">
            <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-stone-500">
              Quick bid increments
            </p>
            <div className="grid grid-cols-3 gap-2">
              {[100, 250, 500].map((delta) => (
                <button
                  key={delta}
                  type="button"
                  onClick={() => applyQuickIncrement(delta)}
                  className="border border-stone-300 bg-stone-50 py-2 font-mono text-xs text-stone-800 transition-colors hover:border-stone-500 hover:bg-white"
                >
                  +{formatEuro(delta)}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor={bidAmountId}
              className="flex items-center justify-between font-mono text-[10px] uppercase tracking-[0.18em] text-stone-500"
            >
              <span>Your bid (EUR)</span>
              <span>Minimum {formatEuro(minNextBid)}</span>
            </label>
            <div className="flex gap-2">
              <input
                id={bidAmountId}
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
                {submitting ? "Placing bid…" : "Place bid"}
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
                  Configure Supabase →
                </Link>
              )}
            </div>
          )}

        </form>
      )}

      {/* Bid History */}
      <div className="space-y-3 border-t border-stone-100 pt-4">
        <div className="flex items-center justify-between gap-2">
          <h3 className="font-mono text-[10px] uppercase tracking-[0.18em] text-stone-500">
            Bid history
          </h3>
          {realtimeConnected && !isPreparing && (
            <span className="font-mono text-[10px] text-emerald-700">
              Live updates
            </span>
          )}
        </div>

        {isPreparing ? (
          <p className="text-xs italic text-stone-500">
            Bidding has not opened for this lot yet.
          </p>
        ) : bids.length === 0 ? (
          <p className="text-xs italic text-stone-500">
            No bids yet — be the first to bid.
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
