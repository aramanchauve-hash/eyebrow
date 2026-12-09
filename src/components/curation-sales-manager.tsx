"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { formatClosingSchedule, formatEuro } from "@/lib/data/catalog";
import { createClient } from "@/lib/supabase/client";
import { translateDatabaseMessage } from "@/lib/system-labels";
import { useClock } from "@/lib/use-clock";

export interface ActiveLotSummary {
  id: string;
  slug: string;
  artistName: string;
  title: string;
  currentBidEur: number | null;
  startingPriceEur: number;
  reservePriceEur: number | null;
  bidsCount: number;
  endsAt: string | null;
  openedAt: string | null;
}

interface CurationSalesManagerProps {
  activeLots: ActiveLotSummary[];
}

function canSettleLot(lot: ActiveLotSummary, nowMs: number | null): boolean {
  if (lot.openedAt === null) return true;
  const closingTime = lot.endsAt ? Date.parse(lot.endsAt) : NaN;
  return nowMs !== null && Number.isFinite(closingTime) && closingTime <= nowMs;
}

export function CurationSalesManager({ activeLots }: CurationSalesManagerProps) {
  const router = useRouter();
  const nowMs = useClock();
  const [busyLotId, setBusyLotId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{
    kind: "success" | "error";
    text: string;
  } | null>(null);

  async function handleSettleLot(lot: ActiveLotSummary) {
    if (!canSettleLot(lot, nowMs)) {
      setFeedback({ kind: "error", text: "This auction can only be settled after its seven-day bidding period ends." });
      return;
    }
    setBusyLotId(lot.id);
    setFeedback(null);
    const supabase = createClient();

    const { data, error } = await supabase.rpc("settle_artwork_lot", {
      p_artwork_id: lot.id,
      p_force_by_curator: lot.openedAt === null,
    });

    if (error) {
      setFeedback({ kind: "error", text: translateDatabaseMessage(error.message) });
      setBusyLotId(null);
      return;
    }

    const result = data as {
      status?: string;
      winning_bid_eur?: number | null;
    };
    setBusyLotId(null);
    setFeedback({
      kind: "success",
      text: result.status === "sold"
        ? `“${lot.title}” sold for ${formatEuro(result.winning_bid_eur ?? 0)}.`
        : `“${lot.title}” closed unsold: the reserve was not met or no bids were placed.`,
    });
    router.refresh();
  }

  return (
    <section className="space-y-4 border-t border-stone-200 pt-10">
      <div>
        <p className="font-mono text-[11px] uppercase tracking-[0.2em] text-stone-500">
          Auctions &amp; results
        </p>
        <h2 className="mt-1 font-serif text-3xl font-medium text-stone-950">
          Individual auctions ({activeLots.length})
        </h2>
        <p className="mt-2 text-sm text-stone-600">
          New auctions stay open for seven full days. Results can be confirmed
          after their recorded closing time.
        </p>
      </div>

      {feedback && (
        <div
          role="status"
          className={`border px-4 py-3 text-xs ${feedback.kind === "success"
            ? "border-emerald-200 bg-emerald-50 text-emerald-950"
            : "border-red-200 bg-red-50 text-red-900"}`}
        >
          {feedback.text}
        </div>
      )}

      {activeLots.length === 0 ? (
        <p className="border border-stone-200 bg-white p-6 text-sm text-stone-600">
          No lots are currently open for bidding.
        </p>
      ) : (
        <div className="divide-y divide-stone-200 border border-stone-200 bg-white">
          {activeLots.map((lot) => {
            const canSettle = canSettleLot(lot, nowMs);
            const closingTime = lot.endsAt ? Date.parse(lot.endsAt) : NaN;
            const hasEnded = nowMs !== null && Number.isFinite(closingTime) && closingTime <= nowMs;
            const current = lot.currentBidEur ?? lot.startingPriceEur;
            const reserveMet = lot.reservePriceEur === null ||
              (lot.currentBidEur !== null && lot.currentBidEur >= lot.reservePriceEur);
            return (
              <div
                key={lot.id}
                className="flex flex-wrap items-center justify-between gap-4 p-4"
              >
                <div className="min-w-[220px] space-y-1">
                  <div className="flex flex-wrap items-center gap-2 font-mono text-[10px] uppercase tracking-wider text-stone-500">
                    <span>Individual lot</span>
                    <span>·</span>
                    <span>{lot.bidsCount} bid{lot.bidsCount !== 1 ? "s" : ""}</span>
                    <span>·</span>
                    <span className={reserveMet ? "text-emerald-800" : "text-amber-800"}>
                      {reserveMet ? "Reserve met" : "Below reserve"}
                    </span>
                  </div>
                  <Link
                    href={`/artworks/${lot.slug}`}
                    className="block font-serif text-xl text-stone-950 hover:underline"
                  >
                    {lot.artistName} — <span className="italic">{lot.title}</span>
                  </Link>
                  <p className="text-xs text-stone-500">
                    {formatClosingSchedule(lot.endsAt)}
                    {lot.openedAt !== null && " · Seven-day auction"}
                    {hasEnded && " · Awaiting settlement"}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-4">
                  <div className="text-right">
                    <p className="font-mono text-[10px] uppercase text-stone-400">
                      {lot.currentBidEur !== null ? "Current bid" : "Starting bid"}
                    </p>
                    <p className="font-mono text-sm font-medium text-stone-950">{formatEuro(current)}</p>
                  </div>
                  {canSettle ? (
                    <button
                      type="button"
                      disabled={busyLotId !== null}
                      onClick={() => handleSettleLot(lot)}
                      className="border border-stone-300 bg-stone-50 px-3.5 py-2 text-xs font-medium text-stone-900 transition-colors hover:border-stone-900 hover:bg-white disabled:opacity-50"
                    >
                      {busyLotId === lot.id
                        ? "Confirming..."
                        : lot.openedAt !== null
                          ? "Confirm auction result"
                          : "Sell / Close this lot"}
                    </button>
                  ) : (
                    <p className="max-w-[200px] text-xs text-stone-500">
                      The result can be confirmed after bidding closes.
                    </p>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
