"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useId, useRef, useState } from "react";
import { formatEuro } from "@/lib/data/catalog";
import { translateDatabaseMessage } from "@/lib/system-labels";
import { createClient } from "@/lib/supabase/client";
import type { ArtworkLot, BuyoutOfferEntry, BuyoutOfferStatus } from "@/types/catalog";

interface BuyoutOfferPanelProps {
  artwork: ArtworkLot;
  currentUserId: string | null;
  lastSalePriceEur: number | null;
  supabaseConfigured: boolean;
}

interface DbBuyoutOfferRow {
  id: string;
  artwork_id: string;
  buyer_id: string;
  seller_id: string;
  amount_eur: number;
  counter_amount_eur: number | null;
  message: string | null;
  owner_note: string | null;
  status: string;
  responded_at: string | null;
  created_at: string;
}

function mapOfferRow(row: DbBuyoutOfferRow): BuyoutOfferEntry {
  return {
    id: row.id,
    artworkId: row.artwork_id,
    buyerId: row.buyer_id,
    sellerId: row.seller_id,
    amountEur: row.amount_eur,
    counterAmountEur: row.counter_amount_eur,
    message: row.message,
    ownerNote: row.owner_note,
    status: row.status as BuyoutOfferStatus,
    respondedAt: row.responded_at,
    createdAt: row.created_at,
  };
}

export function BuyoutOfferPanel({
  artwork,
  currentUserId,
  lastSalePriceEur,
  supabaseConfigured,
}: BuyoutOfferPanelProps) {
  const router = useRouter();
  const amountId = useId();
  const noteId = useId();
  const basePrice =
    lastSalePriceEur ??
    artwork.lastSalePriceEur ??
    artwork.winningBidEur ??
    artwork.currentBidEur ??
    artwork.startingPriceEur;
  const suggestedOffer = Math.round((basePrice * 1.15) / 50) * 50;

  const openToOffers = artwork.openToOffers === true;
  const ownerId = artwork.ownerId ?? artwork.winnerId ?? null;
  const [offers, setOffers] = useState<BuyoutOfferEntry[]>([]);
  const [amountInput, setAmountInput] = useState(String(suggestedOffer));
  const [messageInput, setMessageInput] = useState("");
  const [counterDrafts, setCounterDrafts] = useState<Record<string, string>>({});
  const [showRelistForm, setShowRelistForm] = useState(false);
  const [relistStartInput, setRelistStartInput] = useState(
    String(Math.max(100, Math.round((basePrice * 0.9) / 50) * 50))
  );
  const [relistReserveInput, setRelistReserveInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  const isOwner = Boolean(currentUserId && ownerId && currentUserId === ownerId);

  const queryVersion = useRef(0);
  const reloadOffers = useCallback(async () => {
    if (!supabaseConfigured || !currentUserId || !ownerId) return;
    const version = ++queryVersion.current;
    const supabase = createClient();
    const { data, error } = await supabase
      .from("buyout_offers")
      .select("id, artwork_id, buyer_id, seller_id, amount_eur, counter_amount_eur, message, owner_note, status, responded_at, created_at")
      .eq("artwork_id", artwork.id)
      .eq("seller_id", ownerId)
      .in("status", ["pending", "countered"])
      .order("created_at", { ascending: false });

    if (version === queryVersion.current && !error && data) {
      setOffers((data as DbBuyoutOfferRow[]).map(mapOfferRow));
    }
  }, [artwork.id, ownerId, currentUserId, supabaseConfigured]);

  useEffect(() => {
    if (!supabaseConfigured || !currentUserId) return;
    const supabase = createClient();
    let listening = true;
    const refresh = () => { if (listening) void reloadOffers(); };
    const channel = supabase
      .channel(`buyout-offers-${artwork.id}-${currentUserId}`)
      .on("postgres_changes", {
        event: "*", schema: "public", table: "buyout_offers", filter: `artwork_id=eq.${artwork.id}`,
      }, refresh)
      .subscribe((status) => {
        if (status === "SUBSCRIBED") refresh();
      });
    refresh();
    return () => {
      listening = false;
      void supabase.removeChannel(channel);
    };
  }, [artwork.id, currentUserId, supabaseConfigured, reloadOffers]);

  async function handleToggleOpen() {
    if (!supabaseConfigured || !isOwner) return;
    setBusy(true);
    setFeedback(null);
    const nextValue = !openToOffers;
    const supabase = createClient();
    const { error } = await supabase.rpc("set_artwork_open_to_offers", {
      p_artwork_id: artwork.id,
      p_open: nextValue,
    });
    setBusy(false);

    if (error) {
      setFeedback({ type: "error", text: translateDatabaseMessage(error.message) });
      return;
    }

    setFeedback({
      type: "success",
      text: nextValue
        ? "You’re now accepting offers on this piece."
        : "You’ve paused direct offers on this piece.",
    });
    router.refresh();
  }

  async function handleCreateOffer(event: React.FormEvent) {
    event.preventDefault();
    if (!supabaseConfigured || !currentUserId) return;

    const parsed = Number.parseInt(amountInput.replace(/\s+/g, ""), 10);
    if (Number.isNaN(parsed) || parsed < 100) {
      setFeedback({
        type: "error",
        text: "Enter an offer of at least €100.",
      });
      return;
    }

    setBusy(true);
    setFeedback(null);
    const supabase = createClient();
    const { error } = await supabase.rpc("create_buyout_offer", {
      p_artwork_id: artwork.id,
      p_amount_eur: parsed,
      p_message: messageInput.trim() || undefined,
    });
    setBusy(false);

    if (error) {
      setFeedback({ type: "error", text: translateDatabaseMessage(error.message) });
      return;
    }

    setMessageInput("");
    setFeedback({
      type: "success",
      text: `Your offer of ${formatEuro(parsed)} has been sent to the owner.`,
    });
    await reloadOffers();
    router.refresh();
  }

  async function handleRespondOffer(
    offerId: string,
    action: "accept" | "accept_counter" | "counter" | "decline" | "withdraw",
    counterAmount?: number
  ) {
    if (!supabaseConfigured || !currentUserId) return;
    setBusy(true);
    setFeedback(null);
    const supabase = createClient();
    const { error } = await supabase.rpc("respond_buyout_offer", {
      p_offer_id: offerId,
      p_action: action,
      p_counter_amount_eur: counterAmount ?? undefined,
      p_note: undefined,
    });
    setBusy(false);

    if (error) {
      setFeedback({ type: "error", text: translateDatabaseMessage(error.message) });
      return;
    }

    if (action === "accept" || action === "accept_counter") {
      setFeedback({
        type: "success",
        text: "Sale agreed. We’ve updated the owner and the ownership history.",
      });
    } else if (action === "counter") {
      setFeedback({
        type: "success",
        text: "Counter-offer sent to the buyer.",
      });
    } else if (action === "decline") {
      setFeedback({ type: "success", text: "Offer declined." });
    } else {
      setFeedback({ type: "success", text: "Offer withdrawn." });
    }

    await reloadOffers();
    router.refresh();
  }

  async function handleRelist(event: React.FormEvent) {
    event.preventDefault();
    if (!supabaseConfigured || !isOwner) return;

    const startPrice = Number.parseInt(relistStartInput.replace(/\s+/g, ""), 10);
    const reservePrice = relistReserveInput.trim()
      ? Number.parseInt(relistReserveInput.replace(/\s+/g, ""), 10)
      : null;

    if (Number.isNaN(startPrice) || startPrice < 100) {
      setFeedback({
        type: "error",
        text: "Enter a starting bid of at least €100.",
      });
      return;
    }

    if (reservePrice !== null && (Number.isNaN(reservePrice) || reservePrice < startPrice)) {
      setFeedback({
        type: "error",
        text: "The reserve must be at least as much as the starting bid.",
      });
      return;
    }

    setBusy(true);
    setFeedback(null);
    const supabase = createClient();
    const { error } = await supabase.rpc("relist_owned_artwork", {
      p_artwork_id: artwork.id,
      p_starting_price_eur: startPrice,
      p_reserve_price_eur: reservePrice ?? undefined,
      p_duration_days: 7,
    });
    setBusy(false);

    if (error) {
      setFeedback({ type: "error", text: translateDatabaseMessage(error.message) });
      return;
    }

    setShowRelistForm(false);
    setFeedback({
      type: "success",
      text: "Your piece is open for bidding for the next seven days.",
    });
    router.refresh();
  }

  const visibleOffers = currentUserId ? offers : [];
  const activeBuyerOffer = visibleOffers.find(
    (offer) =>
      offer.buyerId === currentUserId &&
      (offer.status === "pending" || offer.status === "countered")
  );
  const incomingOwnerOffers = visibleOffers.filter(
    (offer) =>
      offer.sellerId === currentUserId &&
      (offer.status === "pending" || offer.status === "countered")
  );

  return (
    <div className="space-y-4">
      <div className="border border-stone-200 bg-stone-50 p-4 space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-stone-500">
            Private collection
          </p>
          <span
            className={`rounded-full px-2.5 py-0.5 font-mono text-[10px] uppercase tracking-wider ${
              openToOffers
                ? "border border-emerald-700/30 bg-emerald-50 text-emerald-900"
                : "bg-stone-200 text-stone-700"
            }`}
          >
            {openToOffers ? "Open to offers" : "Off market"}
          </span>
        </div>

        <p className="font-serif text-3xl font-medium text-stone-950">
          {formatEuro(basePrice)}
        </p>
        <p className="text-xs text-stone-600">
          Last sale price on eyebrow · Owned by{" "}
          {artwork.ownerUsername ? (
            <Link
              href={`/u/${artwork.ownerUsername}`}
              className="font-medium text-stone-950 underline underline-offset-4"
            >
              @{artwork.ownerUsername}
            </Link>
          ) : (
            <span className="font-medium text-stone-900">
              {artwork.ownerName ?? "a collector"}
            </span>
          )}
          {artwork.ownerLocation ? ` (${artwork.ownerLocation})` : ""}.
        </p>
      </div>

      {feedback && (
        <div
          className={`border px-3.5 py-2.5 text-xs leading-relaxed ${
            feedback.type === "error"
              ? "border-rose-300 bg-rose-50 text-rose-900"
              : "border-emerald-300 bg-emerald-50 text-emerald-950"
          }`}
        >
          {feedback.text}
        </div>
      )}

      {isOwner ? (
        <div className="space-y-4 border border-stone-200 bg-white p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-xs font-medium text-stone-900">
              You own this piece.
            </p>
            <button
              type="button"
              disabled={busy}
              onClick={handleToggleOpen}
              className="cursor-pointer border border-stone-300 bg-stone-50 px-3 py-1.5 font-mono text-[10px] uppercase tracking-wider text-stone-800 transition-colors hover:border-stone-500 disabled:opacity-50"
            >
              {openToOffers ? "Pause offers" : "Accept offers"}
            </button>
          </div>

          {incomingOwnerOffers.length > 0 && (
            <div className="space-y-3 border-t border-stone-100 pt-3">
              <p className="font-mono text-[10px] uppercase tracking-wider text-stone-500">
                Offers received ({incomingOwnerOffers.length})
              </p>
              {incomingOwnerOffers.map((offer) => (
                <div
                  key={offer.id}
                  className="space-y-2 border border-stone-200 bg-stone-50/70 p-3 text-xs"
                >
                  <div className="flex items-baseline justify-between">
                    <span className="font-serif text-lg text-stone-950">
                      {formatEuro(offer.amountEur)}
                    </span>
                    <span className="font-mono text-[10px] uppercase text-stone-500">
                      {offer.status === "countered"
                        ? `Counter-offer of ${formatEuro(offer.counterAmountEur ?? offer.amountEur)}`
                        : "Pending"}
                    </span>
                  </div>
                  {offer.message && (
                    <p className="italic text-stone-600">&laquo; {offer.message} &raquo;</p>
                  )}
                  {offer.status === "pending" && (
                    <div className="space-y-2 pt-1">
                      <div className="flex flex-wrap gap-2">
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => handleRespondOffer(offer.id, "accept")}
                          className="cursor-pointer bg-stone-950 px-3 py-1.5 text-[11px] font-medium text-stone-50 hover:bg-stone-800 disabled:opacity-50"
                        >
                          Accept {formatEuro(offer.amountEur)}
                        </button>
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => handleRespondOffer(offer.id, "decline")}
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
                          aria-label={`Counter-offer in euros for the offer of ${formatEuro(offer.amountEur)}`}
                          placeholder="Counter-offer (€)"
                          value={counterDrafts[offer.id] ?? ""}
                          onChange={(event) =>
                            setCounterDrafts((prev) => ({
                              ...prev,
                              [offer.id]: event.target.value,
                            }))
                          }
                          className="w-32 border border-stone-300 bg-white px-2.5 py-1 text-xs outline-none focus:border-stone-700"
                        />
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => {
                            const val = Number.parseInt(
                              (counterDrafts[offer.id] ?? "").trim(),
                              10
                            );
                            if (!Number.isNaN(val) && val >= 100) {
                              handleRespondOffer(offer.id, "counter", val);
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
              ))}
            </div>
          )}

          <div className="border-t border-stone-100 pt-3">
            {!showRelistForm ? (
              <button
                type="button"
                onClick={() => setShowRelistForm(true)}
                className="w-full cursor-pointer border border-stone-900 bg-white py-2.5 text-xs font-medium text-stone-950 transition-colors hover:bg-stone-100"
              >
                Relist for auction →
              </button>
            ) : (
              <form onSubmit={handleRelist} className="space-y-3 text-xs">
                <p className="font-mono text-[10px] uppercase tracking-wider text-stone-500">
                  Relist this piece from your collection
                </p>
                <div className="grid grid-cols-2 gap-2">
                  <label className="space-y-1">
                    <span className="text-[11px] text-stone-600">
                      Starting bid (€)
                    </span>
                    <input
                      type="number"
                      min={100}
                      step={50}
                      required
                      value={relistStartInput}
                      onChange={(e) => setRelistStartInput(e.target.value)}
                      className="w-full border border-stone-300 bg-white px-2.5 py-1.5 text-sm outline-none focus:border-stone-700"
                    />
                  </label>
                  <label className="space-y-1">
                    <span className="text-[11px] text-stone-600">
                      Reserve (€), optional
                    </span>
                    <input
                      type="number"
                      min={100}
                      step={50}
                      placeholder="Optional"
                      value={relistReserveInput}
                      onChange={(e) => setRelistReserveInput(e.target.value)}
                      className="w-full border border-stone-300 bg-white px-2.5 py-1.5 text-sm outline-none focus:border-stone-700"
                    />
                  </label>
                </div>
                <p className="text-sm text-stone-700">
                  Bidding opens immediately and runs for seven full days.
                </p>
                <div className="flex gap-2">
                  <button
                    type="submit"
                    disabled={busy}
                    className="flex-1 cursor-pointer bg-stone-950 py-2 font-medium text-stone-50 hover:bg-stone-800 disabled:opacity-50"
                  >
                    {busy ? "Opening auction…" : "Open auction"}
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowRelistForm(false)}
                    className="cursor-pointer border border-stone-300 px-3 py-2 text-stone-700 hover:border-stone-500"
                  >
                    Cancel
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      ) : !openToOffers && !activeBuyerOffer ? (
        <p className="text-sm text-stone-600">The owner is not accepting new offers at the moment.</p>
      ) : !currentUserId ? (
        <Link
          href={`/login?next=${encodeURIComponent(`/artworks/${artwork.slug}`)}`}
          className="block w-full bg-stone-950 py-3.5 text-center text-sm font-medium text-stone-50 transition-colors hover:bg-stone-800"
        >
          Sign in to make an offer →
        </Link>
      ) : (
        <div className="space-y-4">
          {activeBuyerOffer && (
            <div className="space-y-2 border border-amber-300 bg-amber-50/70 p-3.5 text-xs">
              <div className="flex items-baseline justify-between">
                <span className="font-mono text-[10px] uppercase tracking-wider text-amber-900">
                  {activeBuyerOffer.status === "countered"
                    ? "Counter-offer received"
                    : "Your pending offer"}
                </span>
                <span className="font-serif text-lg font-medium text-stone-950">
                  {formatEuro(
                    activeBuyerOffer.status === "countered" &&
                      activeBuyerOffer.counterAmountEur
                      ? activeBuyerOffer.counterAmountEur
                      : activeBuyerOffer.amountEur
                  )}
                </span>
              </div>

              {activeBuyerOffer.status === "countered" &&
                activeBuyerOffer.counterAmountEur && (
                  <p className="text-stone-700">
                    You offered {formatEuro(activeBuyerOffer.amountEur)}. The owner
                    would accept{" "}
                    <strong>{formatEuro(activeBuyerOffer.counterAmountEur)}</strong>.
                  </p>
                )}

              <div className="flex flex-wrap gap-2 pt-1">
                {activeBuyerOffer.status === "countered" &&
                  activeBuyerOffer.counterAmountEur && (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() =>
                        handleRespondOffer(activeBuyerOffer.id, "accept_counter")
                      }
                      className="cursor-pointer bg-stone-950 px-3.5 py-2 text-xs font-medium text-stone-50 hover:bg-stone-800 disabled:opacity-50"
                    >
                      Accept {formatEuro(activeBuyerOffer.counterAmountEur)}
                    </button>
                  )}
                <button
                  type="button"
                  disabled={busy}
                  onClick={() =>
                    handleRespondOffer(activeBuyerOffer.id, "withdraw")
                  }
                  className="cursor-pointer border border-stone-300 bg-white px-3 py-2 text-xs text-stone-700 hover:border-stone-500 disabled:opacity-50"
                >
                  Withdraw my offer
                </button>
              </div>
            </div>
          )}

          {openToOffers && <form onSubmit={handleCreateOffer} className="space-y-3">
            <div>
              <label
                htmlFor={amountId}
                className="block font-mono text-[10px] uppercase tracking-[0.2em] text-stone-500"
              >
                Make a direct offer (EUR)
              </label>
              <div className="relative mt-1.5">
                <input
                  id={amountId}
                  type="number"
                  min={100}
                  step={50}
                  value={amountInput}
                  onChange={(e) => setAmountInput(e.target.value)}
                  className="w-full border border-stone-300 bg-white px-4 py-3 pr-12 font-serif text-2xl text-stone-950 outline-none focus:border-stone-900"
                  required
                />
                <span className="pointer-events-none absolute right-4 top-1/2 -translate-y-1/2 font-serif text-xl text-stone-400">
                  €
                </span>
              </div>
            </div>

            <div>
              <label
                htmlFor={noteId}
                className="block font-mono text-[10px] uppercase tracking-[0.2em] text-stone-500"
              >
                Message to the owner (optional)
              </label>
              <input
                id={noteId}
                type="text"
                maxLength={180}
                value={messageInput}
                onChange={(e) => setMessageInput(e.target.value)}
                placeholder="e.g. I’ve been looking for this model to complete my collection."
                className="mt-1.5 w-full border border-stone-300 bg-white px-3.5 py-2 text-xs text-stone-900 outline-none focus:border-stone-900"
              />
            </div>

            <button
              type="submit"
              disabled={busy}
              className="w-full cursor-pointer bg-stone-950 py-3.5 text-sm font-medium text-stone-50 transition-colors hover:bg-stone-800 disabled:opacity-50"
            >
              {busy ? "Sending…" : "Send offer"}
            </button>
          </form>}
        </div>
      )}
    </div>
  );
}
