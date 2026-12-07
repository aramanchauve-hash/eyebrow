"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { formatClosingSchedule, formatEuro } from "@/lib/data/catalog";
import { createClient } from "@/lib/supabase/client";
import type { VisualPalette } from "@/types/catalog";

export interface ManagedSale {
  id: string;
  slug: string;
  saleNumber: number;
  title: string;
  subtitle: string;
  themeTag: string;
  status: string;
  startsAt: string;
  endsAt: string;
  lotsCount: number;
}

export interface ActiveLotSummary {
  id: string;
  slug: string;
  lotNumber: number;
  auctionId: string | null;
  artistName: string;
  title: string;
  currentBidEur: number | null;
  startingPriceEur: number;
  reservePriceEur: number | null;
  bidsCount: number;
}

interface CurationSalesManagerProps {
  sales: ManagedSale[];
  activeLots: ActiveLotSummary[];
  curatorId: string;
  curatorName: string;
  curatorLocation: string;
}

const PALETTE_OPTIONS: { value: VisualPalette; label: string }[] = [
  { value: "carpathian-ochre", label: "Ocres des Carpates" },
  { value: "barbizon-moss", label: "Gris & mousse de Barbizon" },
  { value: "bucharest-anemone", label: "Carmin & carton gris" },
  { value: "salon-umber", label: "Encre & papier vergé" },
  { value: "krakow-gold", label: "Or & émeraude Sécession" },
  { value: "prague-twilight", label: "Bleu crépusculaire" },
];

const SALE_STATUS_BADGE: Record<string, { label: string; classes: string }> = {
  live: { label: "En cours", classes: "bg-emerald-50 text-emerald-900" },
  upcoming: { label: "À venir", classes: "bg-amber-50 text-amber-900" },
  draft: { label: "Brouillon", classes: "bg-stone-100 text-stone-700" },
  ended: { label: "Clôturée", classes: "bg-stone-900 text-stone-50" },
};

function createSaleSlug(title: string): string {
  const base = title
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 48);
  const suffix = Math.random().toString(36).slice(2, 6);
  return `${base || "vente"}-${suffix}`;
}

function computeSaleDates(
  status: "live" | "upcoming",
  durationDays: number
): { startsAt: string; endsAt: string } {
  const now = Date.now();
  const dayMs = 24 * 60 * 60 * 1000;
  if (status === "upcoming") {
    const startMs = now + 2 * dayMs;
    return {
      startsAt: new Date(startMs).toISOString(),
      endsAt: new Date(startMs + durationDays * dayMs).toISOString(),
    };
  }
  return {
    startsAt: new Date(now).toISOString(),
    endsAt: new Date(now + durationDays * dayMs).toISOString(),
  };
}

export function CurationSalesManager({
  sales,
  activeLots,
  curatorId,
  curatorName,
  curatorLocation,
}: CurationSalesManagerProps) {
  const router = useRouter();
  const [showCreateForm, setShowCreateForm] = useState(false);

  const [title, setTitle] = useState("");
  const [subtitle, setSubtitle] = useState("");
  const [themeTag, setThemeTag] = useState("");
  const [editorialNote, setEditorialNote] = useState("");
  const [coverPalette, setCoverPalette] =
    useState<VisualPalette>("carpathian-ochre");
  const [initialStatus, setInitialStatus] = useState<"live" | "upcoming">(
    "live"
  );
  const [durationDays, setDurationDays] = useState<number>(7);

  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{
    kind: "success" | "error";
    text: string;
  } | null>(null);

  const nextSaleNumber =
    sales.reduce((max, s) => (s.saleNumber > max ? s.saleNumber : max), 0) + 1;

  async function handleCreateSale(event: React.FormEvent) {
    event.preventDefault();
    setFeedback(null);

    if (
      !title.trim() ||
      !subtitle.trim() ||
      !themeTag.trim() ||
      !editorialNote.trim()
    ) {
      setFeedback({
        kind: "error",
        text: "Merci de remplir tous les champs éditoriaux de la vente.",
      });
      return;
    }

    setBusyKey("create-sale");
    const supabase = createClient();
    const { startsAt, endsAt } = computeSaleDates(initialStatus, durationDays);
    const slug = createSaleSlug(title);

    const { error } = await supabase.from("auctions").insert({
      slug,
      sale_number: nextSaleNumber,
      title: title.trim(),
      subtitle: subtitle.trim(),
      theme_tag: themeTag.trim(),
      editorial_note: editorialNote.trim(),
      cover_palette: coverPalette,
      status: initialStatus,
      starts_at: startsAt,
      ends_at: endsAt,
      curator_id: curatorId,
      curator_name: curatorName,
      curator_role: "Direction curatoriale",
      curator_location: curatorLocation || "Paris",
    });

    if (error) {
      setFeedback({ kind: "error", text: error.message });
      setBusyKey(null);
      return;
    }

    setTitle("");
    setSubtitle("");
    setThemeTag("");
    setEditorialNote("");
    setShowCreateForm(false);
    setBusyKey(null);
    setFeedback({
      kind: "success",
      text: `Vente N° ${String(nextSaleNumber).padStart(2, "0")} créée.`,
    });
    router.refresh();
  }

  async function handleOpenSale(saleId: string) {
    setBusyKey(`open-${saleId}`);
    setFeedback(null);
    const supabase = createClient();

    const { error } = await supabase
      .from("auctions")
      .update({ status: "live" })
      .eq("id", saleId);

    if (error) {
      setFeedback({ kind: "error", text: error.message });
      setBusyKey(null);
      return;
    }

    setBusyKey(null);
    setFeedback({ kind: "success", text: "Vente passée en cours (Live)." });
    router.refresh();
  }

  async function handleCloseSale(saleId: string, saleNumber: number) {
    setBusyKey(`close-${saleId}`);
    setFeedback(null);
    const supabase = createClient();

    const { data, error } = await supabase.rpc("close_auction_sale", {
      p_auction_id: saleId,
    });

    if (error) {
      setFeedback({ kind: "error", text: error.message });
      setBusyKey(null);
      return;
    }

    const res = data as { sold_count?: number; unsold_count?: number };
    setBusyKey(null);
    setFeedback({
      kind: "success",
      text: `Vente N° ${String(saleNumber).padStart(2, "0")} clôturée : ${res.sold_count ?? 0} lot(s) adjugé(s), ${res.unsold_count ?? 0} non adjugé(s).`,
    });
    router.refresh();
  }

  async function handleSettleLot(lotId: string, lotNumber: number) {
    setBusyKey(`lot-${lotId}`);
    setFeedback(null);
    const supabase = createClient();

    const { data, error } = await supabase.rpc("settle_artwork_lot", {
      p_artwork_id: lotId,
      p_force_by_curator: true,
    });

    if (error) {
      setFeedback({ kind: "error", text: error.message });
      setBusyKey(null);
      return;
    }

    const res = data as {
      status?: string;
      winning_bid_eur?: number | null;
    };
    setBusyKey(null);
    setFeedback({
      kind: "success",
      text:
        res.status === "sold"
          ? `Lot ${String(lotNumber).padStart(2, "0")} adjugé à ${formatEuro(res.winning_bid_eur ?? 0)}.`
          : `Lot ${String(lotNumber).padStart(2, "0")} clôturé (non adjugé : réserve non atteinte ou aucune offre).`,
    });
    router.refresh();
  }

  return (
    <div className="space-y-10 border-t border-stone-200 pt-12">
      {feedback && (
        <div
          className={`border px-4 py-3 text-xs ${
            feedback.kind === "success"
              ? "border-emerald-200 bg-emerald-50 text-emerald-950"
              : "border-red-200 bg-red-50 text-red-900"
          }`}
        >
          {feedback.text}
        </div>
      )}

      {/* A. Thematic Sales Programming */}
      <section className="space-y-6">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="font-mono text-[11px] uppercase tracking-[0.2em] text-stone-500">
              Programmation &amp; clôture
            </p>
            <h2 className="mt-1 font-serif text-3xl font-medium text-stone-950">
              Ventes thématiques
            </h2>
          </div>

          <button
            type="button"
            onClick={() => setShowCreateForm((v) => !v)}
            className="bg-stone-950 px-5 py-2.5 text-xs font-medium text-stone-50 transition-colors hover:bg-stone-800"
          >
            {showCreateForm
              ? "Fermer le formulaire"
              : `+ Nouvelle vente thématique (N° ${String(nextSaleNumber).padStart(2, "0")})`}
          </button>
        </div>

        {showCreateForm && (
          <form
            onSubmit={handleCreateSale}
            className="space-y-4 border border-stone-300 bg-white p-6"
          >
            <h3 className="font-serif text-2xl text-stone-950">
              Créer la Vente N° {String(nextSaleNumber).padStart(2, "0")}
            </h3>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <label
                  htmlFor="sale-title"
                  className="block font-mono text-[10px] uppercase tracking-[0.18em] text-stone-500"
                >
                  Titre de la vente *
                </label>
                <input
                  id="sale-title"
                  type="text"
                  required
                  placeholder="ex. Peintres femmes oubliées du XXᵉ siècle"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  className="w-full border border-stone-300 bg-white px-3 py-2 text-sm text-stone-950 focus:border-stone-700 focus:outline-none"
                />
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="sale-tag"
                  className="block font-mono text-[10px] uppercase tracking-[0.18em] text-stone-500"
                >
                  Étiquette thématique *
                </label>
                <input
                  id="sale-tag"
                  type="text"
                  required
                  placeholder="ex. Europe & Méditerranée · 1900–1960"
                  value={themeTag}
                  onChange={(e) => setThemeTag(e.target.value)}
                  className="w-full border border-stone-300 bg-white px-3 py-2 text-sm text-stone-950 focus:border-stone-700 focus:outline-none"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="sale-subtitle"
                className="block font-mono text-[10px] uppercase tracking-[0.18em] text-stone-500"
              >
                Sous-titre *
              </label>
              <input
                id="sale-subtitle"
                type="text"
                required
                placeholder="ex. Ateliers de Bucarest, Varsovie et Paris : une histoire parallèle."
                value={subtitle}
                onChange={(e) => setSubtitle(e.target.value)}
                className="w-full border border-stone-300 bg-white px-3 py-2 text-sm text-stone-950 focus:border-stone-700 focus:outline-none"
              />
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="sale-editorial"
                className="block font-mono text-[10px] uppercase tracking-[0.18em] text-stone-500"
              >
                Texte éditorial d&apos;introduction *
              </label>
              <textarea
                id="sale-editorial"
                rows={3}
                required
                placeholder="Le propos curatorial de cette vente thématique…"
                value={editorialNote}
                onChange={(e) => setEditorialNote(e.target.value)}
                className="w-full border border-stone-300 bg-white px-3 py-2 text-sm text-stone-950 focus:border-stone-700 focus:outline-none"
              />
            </div>

            <div className="grid gap-4 sm:grid-cols-3">
              <div className="space-y-1.5">
                <label
                  htmlFor="sale-status"
                  className="block font-mono text-[10px] uppercase tracking-[0.18em] text-stone-500"
                >
                  Statut initial
                </label>
                <select
                  id="sale-status"
                  value={initialStatus}
                  onChange={(e) =>
                    setInitialStatus(e.target.value as "live" | "upcoming")
                  }
                  className="w-full border border-stone-300 bg-white px-3 py-2 text-sm text-stone-900 focus:border-stone-700 focus:outline-none"
                >
                  <option value="live">En cours (Live immédiatement)</option>
                  <option value="upcoming">À venir (ouverture dans 2 j)</option>
                </select>
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="sale-duration"
                  className="block font-mono text-[10px] uppercase tracking-[0.18em] text-stone-500"
                >
                  Durée de la vente
                </label>
                <select
                  id="sale-duration"
                  value={durationDays}
                  onChange={(e) =>
                    setDurationDays(Number.parseInt(e.target.value, 10))
                  }
                  className="w-full border border-stone-300 bg-white px-3 py-2 text-sm text-stone-900 focus:border-stone-700 focus:outline-none"
                >
                  <option value={5}>5 jours</option>
                  <option value={7}>7 jours</option>
                  <option value={10}>10 jours</option>
                  <option value={14}>14 jours</option>
                </select>
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="sale-palette"
                  className="block font-mono text-[10px] uppercase tracking-[0.18em] text-stone-500"
                >
                  Palette dominante
                </label>
                <select
                  id="sale-palette"
                  value={coverPalette}
                  onChange={(e) =>
                    setCoverPalette(e.target.value as VisualPalette)
                  }
                  className="w-full border border-stone-300 bg-white px-3 py-2 text-sm text-stone-900 focus:border-stone-700 focus:outline-none"
                >
                  {PALETTE_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <button
              type="submit"
              disabled={busyKey === "create-sale"}
              className="bg-stone-950 px-6 py-2.5 text-xs font-medium text-stone-50 transition-colors hover:bg-stone-800 disabled:opacity-50"
            >
              {busyKey === "create-sale"
                ? "Création..."
                : "Publier cette vente thématique"}
            </button>
          </form>
        )}

        <div className="grid gap-4 md:grid-cols-2">
          {sales.map((sale) => {
            const badge = SALE_STATUS_BADGE[sale.status] ?? {
              label: sale.status,
              classes: "bg-stone-100 text-stone-700",
            };
            return (
              <div
                key={sale.id}
                className="flex flex-col justify-between border border-stone-200 bg-white p-5"
              >
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2 font-mono text-[10px] uppercase tracking-wider">
                    <span className="text-stone-500">
                      Vente N° {String(sale.saleNumber).padStart(2, "0")} ·{" "}
                      {sale.lotsCount} lot{sale.lotsCount > 1 ? "s" : ""}
                    </span>
                    <span className={`rounded-full px-2.5 py-0.5 ${badge.classes}`}>
                      {badge.label}
                    </span>
                  </div>
                  <Link
                    href={`/sales/${sale.slug}`}
                    className="block font-serif text-2xl font-medium text-stone-950 hover:underline"
                  >
                    {sale.title}
                  </Link>
                  <p className="text-xs text-stone-600">{sale.subtitle}</p>
                  <p className="font-mono text-[11px] text-stone-500">
                    {formatClosingSchedule(sale.endsAt)}
                  </p>
                </div>

                <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-stone-100 pt-3">
                  {(sale.status === "upcoming" || sale.status === "draft") && (
                    <button
                      type="button"
                      disabled={busyKey !== null}
                      onClick={() => handleOpenSale(sale.id)}
                      className="border border-emerald-700/40 bg-emerald-50 px-3 py-1.5 text-xs font-medium text-emerald-950 hover:border-emerald-700 disabled:opacity-50"
                    >
                      Ouvrir les enchères (Live)
                    </button>
                  )}

                  {sale.status === "live" && (
                    <button
                      type="button"
                      disabled={busyKey !== null}
                      onClick={() => handleCloseSale(sale.id, sale.saleNumber)}
                      className="border border-stone-300 bg-white px-3 py-1.5 text-xs font-medium text-stone-800 hover:border-stone-900 disabled:opacity-50"
                    >
                      {busyKey === `close-${sale.id}`
                        ? "Adjudication..."
                        : "Clôturer la vente & adjuger"}
                    </button>
                  )}

                  <Link
                    href={`/sales/${sale.slug}`}
                    className="ml-auto font-mono text-[11px] text-stone-600 underline underline-offset-4 hover:text-stone-950"
                  >
                    Voir la vente →
                  </Link>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* B. Individual Active Lot Closing */}
      <section className="space-y-4 border-t border-stone-200 pt-10">
        <div>
          <p className="font-mono text-[11px] uppercase tracking-[0.2em] text-stone-500">
            Marteau &amp; adjudication
          </p>
          <h2 className="mt-1 font-serif text-3xl font-medium text-stone-950">
            Lots ouverts aux enchères ({activeLots.length})
          </h2>
        </div>

        {activeLots.length === 0 ? (
          <p className="border border-stone-200 bg-white p-6 text-sm text-stone-600">
            Aucun lot actif actuellement.
          </p>
        ) : (
          <div className="divide-y divide-stone-200 border border-stone-200 bg-white">
            {activeLots.map((lot) => {
              const current = lot.currentBidEur ?? lot.startingPriceEur;
              const reserveMet =
                lot.reservePriceEur === null ||
                (lot.currentBidEur !== null &&
                  lot.currentBidEur >= lot.reservePriceEur);
              return (
                <div
                  key={lot.id}
                  className="flex flex-wrap items-center justify-between gap-4 p-4"
                >
                  <div className="min-w-[220px] space-y-1">
                    <div className="flex items-center gap-2 font-mono text-[10px] uppercase tracking-wider text-stone-500">
                      <span>Lot {String(lot.lotNumber).padStart(2, "0")}</span>
                      <span>·</span>
                      <span>
                        {lot.bidsCount} enchère{lot.bidsCount > 1 ? "s" : ""}
                      </span>
                      <span>·</span>
                      <span
                        className={
                          reserveMet ? "text-emerald-800" : "text-amber-800"
                        }
                      >
                        {reserveMet ? "Réserve atteinte" : "Sous réserve"}
                      </span>
                    </div>
                    <Link
                      href={`/artworks/${lot.slug}`}
                      className="block font-serif text-xl text-stone-950 hover:underline"
                    >
                      {lot.artistName} —{" "}
                      <span className="italic">{lot.title}</span>
                    </Link>
                  </div>

                  <div className="flex flex-wrap items-center gap-4">
                    <div className="text-right">
                      <p className="font-mono text-[10px] uppercase text-stone-400">
                        {lot.currentBidEur !== null ? "Enchère" : "Mise à prix"}
                      </p>
                      <p className="font-mono text-sm font-medium text-stone-950">
                        {formatEuro(current)}
                      </p>
                    </div>

                    <button
                      type="button"
                      disabled={busyKey !== null}
                      onClick={() => handleSettleLot(lot.id, lot.lotNumber)}
                      className="border border-stone-300 bg-stone-50 px-3.5 py-2 text-xs font-medium text-stone-900 transition-colors hover:border-stone-900 hover:bg-white disabled:opacity-50"
                    >
                      {busyKey === `lot-${lot.id}`
                        ? "Clôture..."
                        : "Adjuger / Clôturer"}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
