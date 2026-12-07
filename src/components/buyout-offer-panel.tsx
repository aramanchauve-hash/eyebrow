"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { formatEuro } from "@/lib/data/catalog";
import { createClient } from "@/lib/supabase/client";
import type { ArtworkLot, BuyoutOfferEntry, BuyoutOfferStatus } from "@/types/catalog";

interface BuyoutOfferPanelProps {
  artwork: ArtworkLot;
  currentUserId: string | null;
  lastSalePriceEur: number | null;
  supabaseConfigured: boolean;
  onArtworkMutated?: () => Promise<void> | void;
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
  onArtworkMutated,
}: BuyoutOfferPanelProps) {
  const router = useRouter();
  const basePrice =
    lastSalePriceEur ??
    artwork.lastSalePriceEur ??
    artwork.winningBidEur ??
    artwork.currentBidEur ??
    artwork.startingPriceEur;
  const suggestedOffer = Math.round((basePrice * 1.15) / 50) * 50;

  const [openToOffersOverride, setOpenToOffersOverride] = useState<
    boolean | null
  >(null);
  const openToOffers =
    openToOffersOverride ?? artwork.openToOffers !== false;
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
  const [relistDays, setRelistDays] = useState(7);
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  const isOwner = Boolean(currentUserId && ownerId && currentUserId === ownerId);

  const fetchOffers = useCallback(async (): Promise<BuyoutOfferEntry[]> => {
    if (!supabaseConfigured || !currentUserId) {
      return [];
    }
    const supabase = createClient();
    const { data, error } = await supabase
      .from("buyout_offers")
      .select(
        "id, artwork_id, buyer_id, seller_id, amount_eur, counter_amount_eur, message, owner_note, status, responded_at, created_at"
      )
      .eq("artwork_id", artwork.id)
      .order("created_at", { ascending: false })
      .limit(12);

    if (error || !data) {
      return [];
    }
    return (data as DbBuyoutOfferRow[]).map(mapOfferRow);
  }, [artwork.id, currentUserId, supabaseConfigured]);

  useEffect(() => {
    if (!supabaseConfigured || !currentUserId) {
      return;
    }
    let ignore = false;
    fetchOffers().then((rows) => {
      if (!ignore) {
        setOffers(rows);
      }
    });
    return () => {
      ignore = true;
    };
  }, [currentUserId, fetchOffers, supabaseConfigured]);

  async function reloadOffers() {
    const rows = await fetchOffers();
    setOffers(rows);
  }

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
      setFeedback({ type: "error", text: error.message });
      return;
    }

    setOpenToOffersOverride(nextValue);
    setFeedback({
      type: "success",
      text: nextValue
        ? "La pièce est désormais marquée ouverte aux offres."
        : "Les offres directes sont suspendues pour cette pièce.",
    });
    await onArtworkMutated?.();
    router.refresh();
  }

  async function handleCreateOffer(event: React.FormEvent) {
    event.preventDefault();
    if (!supabaseConfigured || !currentUserId) return;

    const parsed = Number.parseInt(amountInput.replace(/\s+/g, ""), 10);
    if (Number.isNaN(parsed) || parsed < 100) {
      setFeedback({
        type: "error",
        text: "Indiquez une proposition d'au moins 100 €.",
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
      setFeedback({ type: "error", text: error.message });
      return;
    }

    setMessageInput("");
    setFeedback({
      type: "success",
      text: `Proposition de ${formatEuro(parsed)} transmise au propriétaire.`,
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
      setFeedback({ type: "error", text: error.message });
      return;
    }

    if (action === "accept" || action === "accept_counter") {
      setFeedback({
        type: "success",
        text: "Rachat conclu : la pièce change de collection et l'historique est mis à jour.",
      });
    } else if (action === "counter") {
      setFeedback({
        type: "success",
        text: "Contre-offre envoyée au collectionneur.",
      });
    } else if (action === "decline") {
      setFeedback({ type: "success", text: "Proposition déclinée." });
    } else {
      setFeedback({ type: "success", text: "Proposition retirée." });
    }

    await reloadOffers();
    await onArtworkMutated?.();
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
        text: "Le prix de départ doit être d'au moins 100 €.",
      });
      return;
    }

    if (reservePrice !== null && (Number.isNaN(reservePrice) || reservePrice < startPrice)) {
      setFeedback({
        type: "error",
        text: "Le prix de réserve doit être supérieur ou égal au prix de départ.",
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
      p_duration_days: relistDays,
    });
    setBusy(false);

    if (error) {
      setFeedback({ type: "error", text: error.message });
      return;
    }

    setShowRelistForm(false);
    setFeedback({
      type: "success",
      text: "La pièce est remise aux enchères en direct.",
    });
    await onArtworkMutated?.();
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
            En collection privée
          </p>
          <span
            className={`rounded-full px-2.5 py-0.5 font-mono text-[10px] uppercase tracking-wider ${
              openToOffers
                ? "border border-emerald-700/30 bg-emerald-50 text-emerald-900"
                : "bg-stone-200 text-stone-700"
            }`}
          >
            {openToOffers ? "Ouvert aux offres" : "Hors marché"}
          </span>
        </div>

        <p className="font-serif text-3xl font-medium text-stone-950">
          {formatEuro(basePrice)}
        </p>
        <p className="text-xs text-stone-600">
          Dernier prix constaté sur eyebrow · Conservée chez{" "}
          {artwork.ownerUsername ? (
            <Link
              href={`/u/${artwork.ownerUsername}`}
              className="font-medium text-stone-950 underline underline-offset-4"
            >
              @{artwork.ownerUsername}
            </Link>
          ) : (
            <span className="font-medium text-stone-900">
              {artwork.ownerName ?? "Collectionneur membre"}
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
              Cette pièce fait partie de votre collection.
            </p>
            <button
              type="button"
              disabled={busy}
              onClick={handleToggleOpen}
              className="cursor-pointer border border-stone-300 bg-stone-50 px-3 py-1.5 font-mono text-[10px] uppercase tracking-wider text-stone-800 transition-colors hover:border-stone-500 disabled:opacity-50"
            >
              {openToOffers ? "Suspendre les offres" : "Ouvrir aux offres"}
            </button>
          </div>

          {incomingOwnerOffers.length > 0 && (
            <div className="space-y-3 border-t border-stone-100 pt-3">
              <p className="font-mono text-[10px] uppercase tracking-wider text-stone-500">
                Offres reçues ({incomingOwnerOffers.length})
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
                        ? `Contre-offre : ${formatEuro(offer.counterAmountEur ?? offer.amountEur)}`
                        : "En attente"}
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
                          Accepter {formatEuro(offer.amountEur)}
                        </button>
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => handleRespondOffer(offer.id, "decline")}
                          className="cursor-pointer border border-stone-300 bg-white px-3 py-1.5 text-[11px] text-stone-700 hover:border-stone-500 disabled:opacity-50"
                        >
                          Décliner
                        </button>
                      </div>
                      <div className="flex items-center gap-2">
                        <input
                          type="number"
                          min={100}
                          step={50}
                          placeholder="Contre-offre €"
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
                          Contre-proposer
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
                Remettre aux enchères →
              </button>
            ) : (
              <form onSubmit={handleRelist} className="space-y-3 text-xs">
                <p className="font-mono text-[10px] uppercase tracking-wider text-stone-500">
                  Nouvelle enchère depuis votre collection
                </p>
                <div className="grid grid-cols-2 gap-2">
                  <label className="space-y-1">
                    <span className="text-[11px] text-stone-600">
                      Prix de départ (€)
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
                      Réserve optionnelle (€)
                    </span>
                    <input
                      type="number"
                      min={100}
                      step={50}
                      placeholder="Optionnel"
                      value={relistReserveInput}
                      onChange={(e) => setRelistReserveInput(e.target.value)}
                      className="w-full border border-stone-300 bg-white px-2.5 py-1.5 text-sm outline-none focus:border-stone-700"
                    />
                  </label>
                </div>
                <label className="block space-y-1">
                  <span className="text-[11px] text-stone-600">
                    Durée de la vente
                  </span>
                  <select
                    value={relistDays}
                    onChange={(e) => setRelistDays(Number(e.target.value))}
                    className="w-full border border-stone-300 bg-white px-2.5 py-1.5 text-sm outline-none focus:border-stone-700"
                  >
                    <option value={3}>3 jours</option>
                    <option value={5}>5 jours</option>
                    <option value={7}>7 jours</option>
                    <option value={14}>14 jours</option>
                  </select>
                </label>
                <div className="flex gap-2">
                  <button
                    type="submit"
                    disabled={busy}
                    className="flex-1 cursor-pointer bg-stone-950 py-2 font-medium text-stone-50 hover:bg-stone-800 disabled:opacity-50"
                  >
                    {busy ? "Publication..." : "Lancer l'enchère"}
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowRelistForm(false)}
                    className="cursor-pointer border border-stone-300 px-3 py-2 text-stone-700 hover:border-stone-500"
                  >
                    Annuler
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      ) : !currentUserId ? (
        <Link
          href={`/login?next=/artworks/${artwork.slug}`}
          className="block w-full bg-stone-950 py-3.5 text-center text-sm font-medium text-stone-50 transition-colors hover:bg-stone-800"
        >
          Se connecter pour proposer un rachat →
        </Link>
      ) : !openToOffers ? (
        <div className="border border-stone-200 bg-white px-4 py-3 text-xs leading-relaxed text-stone-600">
          Le propriétaire actuel conserve cette pièce hors marché pour le moment.
        </div>
      ) : (
        <div className="space-y-4">
          {activeBuyerOffer && (
            <div className="space-y-2 border border-amber-300 bg-amber-50/70 p-3.5 text-xs">
              <div className="flex items-baseline justify-between">
                <span className="font-mono text-[10px] uppercase tracking-wider text-amber-900">
                  {activeBuyerOffer.status === "countered"
                    ? "Contre-offre reçue"
                    : "Votre offre en attente"}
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
                    Vous aviez proposé {formatEuro(activeBuyerOffer.amountEur)}. Le
                    propriétaire accepte de céder l&apos;œuvre à{" "}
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
                      Accepter {formatEuro(activeBuyerOffer.counterAmountEur)}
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
                  Retirer mon offre
                </button>
              </div>
            </div>
          )}

          <form onSubmit={handleCreateOffer} className="space-y-3">
            <div>
              <label
                htmlFor="buyout-amount"
                className="block font-mono text-[10px] uppercase tracking-[0.2em] text-stone-500"
              >
                Proposer un rachat direct (EUR)
              </label>
              <div className="relative mt-1.5">
                <input
                  id="buyout-amount"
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
                htmlFor="buyout-note"
                className="block font-mono text-[10px] uppercase tracking-[0.2em] text-stone-500"
              >
                Mot au propriétaire (optionnel)
              </label>
              <input
                id="buyout-note"
                type="text"
                maxLength={180}
                value={messageInput}
                onChange={(e) => setMessageInput(e.target.value)}
                placeholder="Ex. Très attaché à cette série, remise en main propre possible à Paris…"
                className="mt-1.5 w-full border border-stone-300 bg-white px-3.5 py-2 text-xs text-stone-900 outline-none focus:border-stone-900"
              />
            </div>

            <button
              type="submit"
              disabled={busy}
              className="w-full cursor-pointer bg-stone-950 py-3.5 text-sm font-medium text-stone-50 transition-colors hover:bg-stone-800 disabled:opacity-50"
            >
              {busy ? "Envoi en cours..." : "Proposer ce rachat"}
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
