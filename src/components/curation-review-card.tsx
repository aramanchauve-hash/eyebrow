"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { ArtworkPlate } from "@/components/artwork-plate";
import { formatEuro } from "@/lib/data/catalog";
import { createClient } from "@/lib/supabase/client";
import type { VisualPalette } from "@/types/catalog";

export interface PendingArtworkRow {
  id: string;
  slug: string;
  lot_number: number;
  auction_id: string | null;
  seller_label: string;
  seller_location: string;
  artist_name: string;
  artist_dates: string | null;
  title: string;
  year_created: string;
  origin_country: string;
  school_movement: string | null;
  medium: string;
  dimensions: string;
  condition_report: string;
  provenance: string;
  curator_note: string;
  visual_palette: string;
  image_urls: string[];
  estimate_low_eur: number;
  estimate_high_eur: number;
  starting_price_eur: number;
  reserve_price_eur: number | null;
  created_at: string;
}

export interface CurationAuctionOption {
  id: string;
  title: string;
  saleNumber: number;
  endsAt: string;
  nextLotNumber: number;
}

interface CurationReviewCardProps {
  lot: PendingArtworkRow;
  auctions: CurationAuctionOption[];
  reviewerId: string;
  reviewerName: string;
}

function computeDefaultEndsAtIso(): string {
  return new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString();
}

export function CurationReviewCard({
  lot,
  auctions,
  reviewerId,
  reviewerName,
}: CurationReviewCardProps) {
  const router = useRouter();
  const initialAuctionId = lot.auction_id ?? auctions[0]?.id ?? "";
  const initialAuction = auctions.find((a) => a.id === initialAuctionId);

  const [auctionId, setAuctionId] = useState(initialAuctionId);
  const [lotNumber, setLotNumber] = useState(
    String(
      lot.lot_number > 1 ? lot.lot_number : (initialAuction?.nextLotNumber ?? 1)
    )
  );
  const [curatorNote, setCuratorNote] = useState(lot.curator_note);
  const [rejectionReason, setRejectionReason] = useState("");
  const [processing, setProcessing] = useState<"approve" | "reject" | null>(
    null
  );
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  function handleAuctionChange(nextId: string) {
    setAuctionId(nextId);
    const found = auctions.find((a) => a.id === nextId);
    if (found) {
      setLotNumber(String(found.nextLotNumber));
    }
  }

  async function handleApprove() {
    setErrorMsg(null);
    const parsedLotNumber = Number.parseInt(lotNumber, 10);
    if (!Number.isFinite(parsedLotNumber) || parsedLotNumber < 1) {
      setErrorMsg("Le numéro de lot doit être un entier positif.");
      return;
    }
    if (!curatorNote.trim()) {
      setErrorMsg("Merci de renseigner la note curatoriale du lot.");
      return;
    }

    setProcessing("approve");
    const supabase = createClient();
    const selectedAuction = auctions.find((a) => a.id === auctionId);

    const { error } = await supabase
      .from("artworks")
      .update({
        status: "active",
        auction_id: auctionId || null,
        lot_number: parsedLotNumber,
        curator_note: curatorNote.trim(),
        curator_name: reviewerName,
        curated_by: reviewerId,
        ends_at: selectedAuction?.endsAt ?? computeDefaultEndsAtIso(),
        rejection_reason: null,
      })
      .eq("id", lot.id);

    if (error) {
      setErrorMsg(error.message);
      setProcessing(null);
      return;
    }

    router.refresh();
  }

  async function handleReject() {
    setErrorMsg(null);
    if (!rejectionReason.trim()) {
      setErrorMsg(
        "Indiquez le motif ou le complément demandé au vendeur avant de refuser."
      );
      return;
    }

    setProcessing("reject");
    const supabase = createClient();

    const { error } = await supabase
      .from("artworks")
      .update({
        status: "rejected",
        rejection_reason: rejectionReason.trim(),
        curated_by: reviewerId,
      })
      .eq("id", lot.id);

    if (error) {
      setErrorMsg(error.message);
      setProcessing(null);
      return;
    }

    router.refresh();
  }

  return (
    <article className="grid gap-8 border border-stone-200 bg-white p-6 lg:grid-cols-12">
      {/* Visuals & Dossier */}
      <div className="space-y-4 lg:col-span-5">
        <ArtworkPlate
          title={lot.title}
          artistName={lot.artist_name}
          palette={lot.visual_palette as VisualPalette}
          imageUrls={lot.image_urls}
          lotNumber={Number.parseInt(lotNumber, 10) || lot.lot_number}
        />

        {lot.image_urls.length > 1 && (
          <div className="grid grid-cols-3 gap-2">
            {lot.image_urls.map((url, idx) => (
              <a
                key={url}
                href={url}
                target="_blank"
                rel="noopener noreferrer"
                className="aspect-[4/3] overflow-hidden border border-stone-200 bg-stone-100"
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={url}
                  alt={`Vue ${idx + 1} — ${lot.title}`}
                  className="h-full w-full object-cover"
                />
              </a>
            ))}
          </div>
        )}

        <div className="border-t border-stone-100 pt-3 text-xs text-stone-600">
          <p className="font-mono text-[10px] uppercase tracking-wider text-stone-400">
            Déposant
          </p>
          <p className="mt-1 font-medium text-stone-900">
            {lot.seller_label}
          </p>
          <p>{lot.seller_location}</p>
        </div>
      </div>

      {/* Review & Decision Controls */}
      <div className="space-y-5 lg:col-span-7">
        <div className="space-y-1 border-b border-stone-100 pb-4">
          <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-amber-800">
            En attente de curation · {lot.origin_country}
            {lot.school_movement ? ` · ${lot.school_movement}` : ""}
          </p>
          <h3 className="font-serif text-3xl font-medium text-stone-950">
            {lot.artist_name}
            {lot.artist_dates ? ` (${lot.artist_dates})` : ""}
          </h3>
          <p className="font-serif text-xl italic text-stone-700">
            {lot.title}, {lot.year_created}
          </p>
          <p className="pt-1 text-xs text-stone-500">
            {lot.medium} · {lot.dimensions}
          </p>
        </div>

        <div className="grid gap-3 bg-stone-50 p-4 text-xs sm:grid-cols-3">
          <div>
            <p className="font-mono text-[10px] uppercase text-stone-400">
              Estimation
            </p>
            <p className="mt-0.5 font-mono font-medium text-stone-900">
              {formatEuro(lot.estimate_low_eur)} –{" "}
              {formatEuro(lot.estimate_high_eur)}
            </p>
          </div>
          <div>
            <p className="font-mono text-[10px] uppercase text-stone-400">
              Mise à prix
            </p>
            <p className="mt-0.5 font-mono font-medium text-stone-900">
              {formatEuro(lot.starting_price_eur)}
            </p>
          </div>
          <div>
            <p className="font-mono text-[10px] uppercase text-stone-400">
              Réserve
            </p>
            <p className="mt-0.5 font-mono text-stone-800">
              {lot.reserve_price_eur !== null
                ? formatEuro(lot.reserve_price_eur)
                : "Sans réserve"}
            </p>
          </div>
        </div>

        <div className="space-y-3 text-xs leading-relaxed text-stone-700">
          <div>
            <span className="font-mono text-[10px] uppercase tracking-wider text-stone-400">
              Provenance :
            </span>{" "}
            {lot.provenance}
          </div>
          <div>
            <span className="font-mono text-[10px] uppercase tracking-wider text-stone-400">
              État :
            </span>{" "}
            {lot.condition_report}
          </div>
        </div>

        <div className="grid gap-4 border-t border-stone-100 pt-4 sm:grid-cols-3">
          <div className="space-y-1.5 sm:col-span-2">
            <label
              htmlFor={`auction-${lot.id}`}
              className="block font-mono text-[10px] uppercase tracking-[0.18em] text-stone-500"
            >
              Vente thématique assignée
            </label>
            <select
              id={`auction-${lot.id}`}
              value={auctionId}
              onChange={(e) => handleAuctionChange(e.target.value)}
              className="w-full border border-stone-300 bg-white px-3 py-2 text-xs text-stone-900 focus:border-stone-700 focus:outline-none"
            >
              {auctions.map((a) => (
                <option key={a.id} value={a.id}>
                  Vente N° {String(a.saleNumber).padStart(2, "0")} — {a.title}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor={`lot-num-${lot.id}`}
              className="block font-mono text-[10px] uppercase tracking-[0.18em] text-stone-500"
            >
              N° de lot
            </label>
            <input
              id={`lot-num-${lot.id}`}
              type="number"
              min={1}
              value={lotNumber}
              onChange={(e) => setLotNumber(e.target.value)}
              className="w-full border border-stone-300 bg-white px-3 py-2 font-mono text-xs text-stone-950 focus:border-stone-700 focus:outline-none"
            />
          </div>
        </div>

        <div className="space-y-1.5">
          <label
            htmlFor={`note-${lot.id}`}
            className="block font-mono text-[10px] uppercase tracking-[0.18em] text-stone-500"
          >
            Note curatoriale publiée (« L&apos;œil du curateur »)
          </label>
          <textarea
            id={`note-${lot.id}`}
            rows={3}
            value={curatorNote}
            onChange={(e) => setCuratorNote(e.target.value)}
            className="w-full border border-stone-300 bg-white px-3 py-2 text-xs leading-relaxed text-stone-950 focus:border-stone-700 focus:outline-none"
          />
        </div>

        <div className="space-y-1.5">
          <label
            htmlFor={`reject-${lot.id}`}
            className="block font-mono text-[10px] uppercase tracking-[0.18em] text-stone-500"
          >
            Motif de refus ou complément demandé (si non retenu)
          </label>
          <input
            id={`reject-${lot.id}`}
            type="text"
            placeholder="Ex. Merci de joindre une photo nette du verso et une date d'acquisition."
            value={rejectionReason}
            onChange={(e) => setRejectionReason(e.target.value)}
            className="w-full border border-stone-300 bg-white px-3 py-2 text-xs text-stone-950 focus:border-stone-700 focus:outline-none"
          />
        </div>

        {errorMsg && (
          <div className="border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-900">
            {errorMsg}
          </div>
        )}

        <div className="flex flex-wrap items-center gap-3 pt-1">
          <button
            type="button"
            disabled={processing !== null}
            onClick={handleApprove}
            className="bg-stone-950 px-5 py-2.5 text-xs font-medium text-stone-50 transition-colors hover:bg-stone-800 disabled:opacity-50"
          >
            {processing === "approve"
              ? "Publication..."
              : "Valider & publier aux enchères"}
          </button>

          <button
            type="button"
            disabled={processing !== null}
            onClick={handleReject}
            className="border border-stone-300 bg-white px-4 py-2.5 text-xs font-medium text-stone-800 transition-colors hover:border-red-400 hover:text-red-900 disabled:opacity-50"
          >
            {processing === "reject"
              ? "Enregistrement..."
              : "Refuser / Demander un complément"}
          </button>
        </div>
      </div>
    </article>
  );
}
