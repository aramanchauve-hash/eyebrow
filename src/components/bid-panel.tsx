"use client";

import Link from "next/link";
import { useState, useSyncExternalStore } from "react";
import { formatClosingSchedule, formatEuro } from "@/lib/data/catalog";
import { createClient } from "@/lib/supabase/client";
import type { ArtworkLot, BidEntry } from "@/types/catalog";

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

export function BidPanel({
  artwork,
  initialBids,
  supabaseConfigured,
}: BidPanelProps) {
  const [currentBid, setCurrentBid] = useState<number | null>(
    artwork.currentBidEur
  );
  const [bidsCount, setBidsCount] = useState<number>(artwork.bidsCount);
  const [bids, setBids] = useState<BidEntry[]>(initialBids);
  const [endsAt, setEndsAt] = useState<string | null>(artwork.endsAt);
  const nowBucketMs = useSyncExternalStore(
    subscribeThirtySeconds,
    getClientBucketSnapshot,
    getServerBucketSnapshot
  );
  const countdown = computeCountdownText(endsAt, nowBucketMs);

  const baseAmount = currentBid ?? artwork.startingPriceEur;
  const minIncrement =
    currentBid === null ? 0 : Math.max(50, Math.floor(currentBid / 20));
  const minNextBid = baseAmount + minIncrement;

  const [bidInput, setBidInput] = useState<string>(String(minNextBid));
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<{
    kind: "success" | "preview" | "error";
    text: string;
  } | null>(null);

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
      try {
        const supabase = createClient();
        const {
          data: { user },
        } = await supabase.auth.getUser();

        if (user) {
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
          setCurrentBid(finalAmount);
          setBidsCount(payload.bids_count ?? bidsCount + 1);
          if (payload.ends_at) {
            setEndsAt(payload.ends_at);
          }
          setBids((prev) => [
            {
              id: payload.bid_id ?? `bid-${Date.now()}`,
              artworkId: artwork.id,
              bidderLabel: payload.bidder_label ?? "Vous",
              amountEur: finalAmount,
              createdAt: "now",
            },
            ...prev,
          ]);
          const nextMin =
            finalAmount + Math.max(50, Math.floor(finalAmount / 20));
          setBidInput(String(nextMin));
          setFeedback({
            kind: "success",
            text: `Enchère enregistrée à ${formatEuro(finalAmount)}.`,
          });
          setSubmitting(false);
          return;
        }
      } catch {
        // Fallback cleanly to interactive preview if session/RPC unavailable
      }
    }

    // Interactive preview bid (before auth is wired or before .env.local is connected)
    setCurrentBid(parsedAmount);
    setBidsCount((prev) => prev + 1);
    setBids((prev) => [
      {
        id: `preview-${Date.now()}`,
        artworkId: artwork.id,
        bidderLabel: "Vous (mode aperçu)",
        amountEur: parsedAmount,
        createdAt: "now",
      },
      ...prev,
    ]);

    const nextMin = parsedAmount + Math.max(50, Math.floor(parsedAmount / 20));
    setBidInput(String(nextMin));
    setFeedback({
      kind: "preview",
      text: supabaseConfigured
        ? `Simulation locale à ${formatEuro(parsedAmount)} (connectez un compte collectionneur à l'étape Auth pour enregistrer en base).`
        : `Simulation locale à ${formatEuro(parsedAmount)}. Reliez votre projet Supabase pour enregistrer les enchères en direct.`,
    });
    setSubmitting(false);
  }

  const reserveReached =
    artwork.reservePriceEur !== null &&
    currentBid !== null &&
    currentBid >= artwork.reservePriceEur;

  return (
    <aside className="space-y-6 border border-stone-200 bg-white p-6 shadow-xs lg:sticky lg:top-8">
      {/* Status & Countdown */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-stone-100 pb-4">
        <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-2.5 py-0.5 font-mono text-[10px] uppercase tracking-wider text-emerald-900">
          <span className="h-1.5 w-1.5 rounded-full bg-emerald-600" />
          Lot {String(artwork.lotNumber).padStart(2, "0")} · Enchères ouvertes
        </span>
        <span className="font-mono text-[11px] text-stone-600">
          {countdown ?? formatClosingSchedule(endsAt)}
        </span>
      </div>

      {/* Price & Estimate */}
      <div className="space-y-4">
        <div className="flex items-baseline justify-between gap-4">
          <div>
            <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-stone-400">
              {currentBid !== null ? "Enchère actuelle" : "Mise à prix"}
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

      {/* Quick increments + Form */}
      <form onSubmit={handleSubmit} className="space-y-4 border-t border-stone-100 pt-4">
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
              disabled={submitting}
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

      {/* Bid History */}
      <div className="space-y-3 border-t border-stone-100 pt-4">
        <h3 className="font-mono text-[10px] uppercase tracking-[0.18em] text-stone-500">
          Historique des enchères
        </h3>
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
