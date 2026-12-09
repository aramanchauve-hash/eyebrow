"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { formatEuro } from "@/lib/data/catalog";
import { createClient } from "@/lib/supabase/client";
import { translateDatabaseMessage } from "@/lib/system-labels";
import type { BuyoutOfferStatus } from "@/types/catalog";

export interface AccountBuyoutOfferItem {
  id: string;
  artworkId: string;
  artworkSlug: string;
  artworkTitle: string;
  artistName: string;
  counterpartyName: string;
  counterpartyUsername: string | null;
  amountEur: number;
  counterAmountEur: number | null;
  message: string | null;
  status: BuyoutOfferStatus;
  createdAt: string;
}

interface BuyoutOffersManagerProps {
  incomingOffers: AccountBuyoutOfferItem[];
  sentOffers: AccountBuyoutOfferItem[];
}

const OFFER_STATUS_LABELS: Record<
  BuyoutOfferStatus,
  { label: string; style: string }
> = {
  pending: {
    label: "Pending",
    style: "border-amber-300 bg-amber-50 text-amber-900",
  },
  countered: {
    label: "Counter-offer",
    style: "border-amber-400 bg-amber-100/70 text-amber-950",
  },
  accepted: {
    label: "Accepted",
    style: "border-emerald-300 bg-emerald-50 text-emerald-900",
  },
  declined: {
    label: "Declined",
    style: "border-stone-200 bg-stone-100 text-stone-600",
  },
  withdrawn: {
    label: "Withdrawn",
    style: "border-stone-200 bg-stone-100 text-stone-500",
  },
  expired: {
    label: "Expired",
    style: "border-stone-200 bg-stone-100 text-stone-500",
  },
};

export function BuyoutOffersManager({
  incomingOffers,
  sentOffers,
}: BuyoutOffersManagerProps) {
  const router = useRouter();
  const [counterDrafts, setCounterDrafts] = useState<Record<string, string>>({});
  const [busyId, setBusyId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  async function runAction(
    offerId: string,
    action: "accept" | "accept_counter" | "counter" | "decline" | "withdraw",
    counterAmount?: number
  ) {
    setBusyId(offerId);
    setFeedback(null);
    const supabase = createClient();
    const { error } = await supabase.rpc("respond_buyout_offer", {
      p_offer_id: offerId,
      p_action: action,
      p_counter_amount_eur: counterAmount ?? undefined,
      p_note: undefined,
    });
    setBusyId(null);

    if (error) {
      setFeedback({ type: "error", text: translateDatabaseMessage(error.message) });
      return;
    }

    setFeedback({
      type: "success",
      text:
        action === "accept" || action === "accept_counter"
          ? "Direct purchase agreed. Ownership of the piece has been transferred."
          : "Response saved.",
    });
    router.refresh();
  }

  return (
    <div id="offres" className="space-y-6">
      {feedback && (
        <div
          role={feedback.type === "error" ? "alert" : "status"}
          className={`border px-4 py-3 text-xs ${
            feedback.type === "error"
              ? "border-rose-300 bg-rose-50 text-rose-900"
              : "border-emerald-300 bg-emerald-50 text-emerald-950"
          }`}
        >
          {feedback.text}
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-2">
        {/* Offers received on owned pieces */}
        <div className="space-y-4 border border-stone-200 bg-white p-6">
          <div className="flex items-baseline justify-between">
            <h3 className="font-serif text-xl font-medium text-stone-950">
              Offers received ({incomingOffers.length})
            </h3>
            <span className="font-mono text-[10px] uppercase tracking-wider text-stone-400">
              On your pieces
            </span>
          </div>

          {incomingOffers.length === 0 ? (
            <p className="text-sm text-stone-500">
              You haven’t received any offers yet.
            </p>
          ) : (
            <div className="space-y-3">
              {incomingOffers.map((offer) => {
                const badge = OFFER_STATUS_LABELS[offer.status];
                const isBusy = busyId === offer.id;
                return (
                  <div
                    key={offer.id}
                    className="space-y-2.5 border border-stone-200 bg-stone-50/70 p-4 text-xs"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <Link
                          href={`/artworks/${offer.artworkSlug}`}
                          className="font-serif text-base font-medium text-stone-950 hover:underline"
                        >
                          {offer.artistName} —{" "}
                          <span className="italic">{offer.artworkTitle}</span>
                        </Link>
                        <p className="mt-0.5 text-stone-600">
                          From{" "}
                          {offer.counterpartyUsername ? (
                            <Link
                              href={`/u/${offer.counterpartyUsername}`}
                              className="font-medium text-stone-900 underline underline-offset-2"
                            >
                              @{offer.counterpartyUsername}
                            </Link>
                          ) : (
                            offer.counterpartyName
                          )}
                        </p>
                      </div>
                      <span
                        className={`rounded-full border px-2 py-0.5 font-mono text-[10px] uppercase tracking-wider ${badge.style}`}
                      >
                        {badge.label}
                      </span>
                    </div>

                    <div className="flex items-baseline gap-3">
                      <span className="font-serif text-xl font-medium text-stone-950">
                        {formatEuro(offer.amountEur)}
                      </span>
                      {offer.counterAmountEur && (
                        <span className="font-mono text-[11px] text-amber-900">
                          Counter-offer : {formatEuro(offer.counterAmountEur)}
                        </span>
                      )}
                    </div>

                    {offer.message && (
                      <p className="italic text-stone-600">
                        &laquo; {offer.message} &raquo;
                      </p>
                    )}

                    {offer.status === "pending" && (
                      <div className="space-y-2 border-t border-stone-200/70 pt-2.5">
                        <div className="flex flex-wrap gap-2">
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => runAction(offer.id, "accept")}
                            className="cursor-pointer bg-stone-950 px-3 py-1.5 text-[11px] font-medium text-stone-50 hover:bg-stone-800 disabled:opacity-50"
                          >
                            Accept {formatEuro(offer.amountEur)}
                          </button>
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => runAction(offer.id, "decline")}
                            className="cursor-pointer border border-stone-300 bg-white px-3 py-1.5 text-[11px] text-stone-700 hover:border-stone-500 disabled:opacity-50"
                          >
                            Decline
                          </button>
                        </div>
                        <div className="flex items-center gap-2">
                          <input
                            type="number"
                            min={100}
                            step={50}
                            placeholder="Counter-offer €"
                            aria-label={`Counter-offer in euros for ${offer.artworkTitle}`}
                            value={counterDrafts[offer.id] ?? ""}
                            onChange={(e) =>
                              setCounterDrafts((prev) => ({
                                ...prev,
                                [offer.id]: e.target.value,
                              }))
                            }
                            className="w-32 border border-stone-300 bg-white px-2.5 py-1 text-xs outline-none focus:border-stone-700"
                          />
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => {
                              const parsed = Number.parseInt(
                                (counterDrafts[offer.id] ?? "").trim(),
                                10
                              );
                              if (!Number.isNaN(parsed) && parsed >= 100) {
                                runAction(offer.id, "counter", parsed);
                              } else {
                                setFeedback({
                                  type: "error",
                                  text: "Enter a counter-offer of at least €100.",
                                });
                              }
                            }}
                            className="cursor-pointer border border-stone-800 bg-white px-2.5 py-1 text-[11px] font-medium text-stone-900 hover:bg-stone-100 disabled:opacity-50"
                          >
                            Send counter-offer
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Sent offers */}
        <div className="space-y-4 border border-stone-200 bg-white p-6">
          <div className="flex items-baseline justify-between">
            <h3 className="font-serif text-xl font-medium text-stone-950">
              Offers I’ve sent ({sentOffers.length})
            </h3>
            <span className="font-mono text-[10px] uppercase tracking-wider text-stone-400">
              Direct purchase offers
            </span>
          </div>

          {sentOffers.length === 0 ? (
            <p className="text-sm text-stone-500">
              You haven’t made a direct offer on a piece in a collection yet.
            </p>
          ) : (
            <div className="space-y-3">
              {sentOffers.map((offer) => {
                const badge = OFFER_STATUS_LABELS[offer.status];
                const isBusy = busyId === offer.id;
                return (
                  <div
                    key={offer.id}
                    className="space-y-2.5 border border-stone-200 bg-stone-50/70 p-4 text-xs"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <Link
                          href={`/artworks/${offer.artworkSlug}`}
                          className="font-serif text-base font-medium text-stone-950 hover:underline"
                        >
                          {offer.artistName} —{" "}
                          <span className="italic">{offer.artworkTitle}</span>
                        </Link>
                        <p className="mt-0.5 text-stone-600">
                          Owner{" "}
                          {offer.counterpartyUsername ? (
                            <Link
                              href={`/u/${offer.counterpartyUsername}`}
                              className="font-medium text-stone-900 underline underline-offset-2"
                            >
                              @{offer.counterpartyUsername}
                            </Link>
                          ) : (
                            offer.counterpartyName
                          )}
                        </p>
                      </div>
                      <span
                        className={`rounded-full border px-2 py-0.5 font-mono text-[10px] uppercase tracking-wider ${badge.style}`}
                      >
                        {badge.label}
                      </span>
                    </div>

                    <div className="flex items-baseline gap-3">
                      <span className="font-serif text-xl font-medium text-stone-950">
                        {formatEuro(offer.amountEur)}
                      </span>
                      {offer.counterAmountEur && (
                        <span className="font-mono text-[11px] font-medium text-amber-900">
                          Counter-offer : {formatEuro(offer.counterAmountEur)}
                        </span>
                      )}
                    </div>

                    {(offer.status === "pending" ||
                      offer.status === "countered") && (
                      <div className="flex flex-wrap gap-2 border-t border-stone-200/70 pt-2.5">
                        {offer.status === "countered" &&
                          offer.counterAmountEur && (
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() =>
                                runAction(offer.id, "accept_counter")
                              }
                              className="cursor-pointer bg-stone-950 px-3 py-1.5 text-[11px] font-medium text-stone-50 hover:bg-stone-800 disabled:opacity-50"
                            >
                              Accept {formatEuro(offer.counterAmountEur)}
                            </button>
                          )}
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => runAction(offer.id, "withdraw")}
                          className="cursor-pointer border border-stone-300 bg-white px-3 py-1.5 text-[11px] text-stone-700 hover:border-stone-500 disabled:opacity-50"
                        >
                          Withdraw
                        </button>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
