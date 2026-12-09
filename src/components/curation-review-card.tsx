"use client";

import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { ArtworkPlate } from "@/components/artwork-plate";
import { formatClosingSchedule, formatEuro } from "@/lib/data/catalog";
import { createClient } from "@/lib/supabase/client";
import type { VisualPalette } from "@/types/catalog";
import { translateDatabaseMessage, translateSystemLabel } from "@/lib/system-labels";

export interface PendingArtworkRow {
  id: string;
  slug: string;
  lot_number: number;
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

interface CurationReviewCardProps {
  lot: PendingArtworkRow;
  reviewerId: string;
  reviewerName: string;
}

export function CurationReviewCard({
  lot,
  reviewerId,
  reviewerName,
}: CurationReviewCardProps) {
  const router = useRouter();
  const actionInFlight = useRef(false);
  const [curatorNote, setCuratorNote] = useState(lot.curator_note);
  const [rejectionReason, setRejectionReason] = useState("");
  const [processing, setProcessing] = useState<"approve" | "reject" | null>(
    null
  );
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [reviewClosed, setReviewClosed] = useState(false);
  const [confirmation, setConfirmation] = useState<string | null>(null);

  async function handleReview(decision: "approve" | "reject") {
    if (actionInFlight.current || reviewClosed) return;
    setErrorMsg(null);
    if (decision === "approve" && !curatorNote.trim()) {
      setErrorMsg("Please add a curator's note for this lot.");
      return;
    }
    if (decision === "reject" && !rejectionReason.trim()) {
      setErrorMsg("Please give the seller a reason or explain what information is missing.");
      return;
    }

    actionInFlight.current = true;
    setProcessing(decision);
    try {
      const supabase = createClient();
      const changes = decision === "approve" ? {
        status: "active",
        auction_id: null,
        curator_note: curatorNote.trim(),
        curator_name: reviewerName,
        curated_by: reviewerId,
        rejection_reason: null,
      } : {
        status: "rejected",
        rejection_reason: rejectionReason.trim(),
        curated_by: reviewerId,
      };
      const { data, error } = await supabase
        .from("artworks")
        .update(changes)
        .eq("id", lot.id)
        .eq("status", "pending_curation")
        .select(decision === "approve" ? "id, opened_at, ends_at" : "id")
        .maybeSingle();

      if (error) {
        const missingTimingColumn = decision === "approve"
          && ["42703", "PGRST204"].includes(error.code)
          && /opened_at/.test(`${error.message} ${error.details ?? ""}`);
        setErrorMsg(missingTimingColumn
          ? "Apply migration 0018 before opening a seven-day auction. No opening has been confirmed."
          : translateDatabaseMessage(error.message));
        return;
      }
      if (!data) {
        setReviewClosed(true);
        setErrorMsg("This lot is no longer awaiting review, or your access has changed. Refresh the dashboard before reviewing it again.");
        router.refresh();
        return;
      }

      setReviewClosed(true);
      if (decision === "approve") {
        const openedAt = "opened_at" in data && typeof data.opened_at === "string" ? data.opened_at : null;
        const endsAt = "ends_at" in data && typeof data.ends_at === "string" ? data.ends_at : null;
        const openedTime = openedAt ? Date.parse(openedAt) : NaN;
        const closingTime = endsAt ? Date.parse(endsAt) : NaN;
        if (!Number.isFinite(openedTime) || !Number.isFinite(closingTime) || closingTime <= openedTime) {
          setErrorMsg("The auction opening time could not be confirmed. Refresh the dashboard and check the lot before taking further action.");
          router.refresh();
          return;
        }
        setConfirmation(`Auction opened. ${formatClosingSchedule(endsAt)}.`);
      } else {
        setConfirmation("Review saved.");
      }
      router.refresh();
    } catch (error) {
      setErrorMsg(error instanceof Error
        ? translateDatabaseMessage(error.message)
        : "Unable to save this review. Please try again.");
    } finally {
      actionInFlight.current = false;
      setProcessing(null);
    }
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
          lotNumber={lot.lot_number}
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
                  alt={`View ${idx + 1} — ${lot.title}`}
                  className="h-full w-full object-cover"
                />
              </a>
            ))}
          </div>
        )}

        <div className="border-t border-stone-100 pt-3 text-xs text-stone-600">
          <p className="font-mono text-[10px] uppercase tracking-wider text-stone-400">
            Consignor
          </p>
          <p className="mt-1 font-medium text-stone-900">
            {translateSystemLabel(lot.seller_label)}
          </p>
          <p>{lot.seller_location}</p>
        </div>
      </div>

      {/* Review & Decision Controls */}
      <div className="space-y-5 lg:col-span-7">
        <div className="space-y-1 border-b border-stone-100 pb-4">
          <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-amber-800">
            Awaiting review · {lot.origin_country}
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
              Estimate
            </p>
            <p className="mt-0.5 font-mono font-medium text-stone-900">
              {formatEuro(lot.estimate_low_eur)} –{" "}
              {formatEuro(lot.estimate_high_eur)}
            </p>
          </div>
          <div>
            <p className="font-mono text-[10px] uppercase text-stone-400">
              Starting bid
            </p>
            <p className="mt-0.5 font-mono font-medium text-stone-900">
              {formatEuro(lot.starting_price_eur)}
            </p>
          </div>
          <div>
            <p className="font-mono text-[10px] uppercase text-stone-400">
              Reserve
            </p>
            <p className="mt-0.5 font-mono text-stone-800">
              {lot.reserve_price_eur !== null
                ? formatEuro(lot.reserve_price_eur)
                : "No reserve"}
            </p>
          </div>
        </div>

        <div className="space-y-3 text-xs leading-relaxed text-stone-700">
          <div>
            <span className="font-mono text-[10px] uppercase tracking-wider text-stone-400">
              Provenance:
            </span>{" "}
            {lot.provenance}
          </div>
          <div>
            <span className="font-mono text-[10px] uppercase tracking-wider text-stone-400">
              Condition:
            </span>{" "}
            {lot.condition_report}
          </div>
        </div>

        <div className="space-y-1.5 border-t border-stone-100 pt-4">
          <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-stone-500">
            Auction duration · 7 days
          </p>
          <p className="text-sm text-stone-700">
            Bidding opens when you approve this lot and runs for seven full days.
            The closing time is set automatically when bidding opens.
          </p>
        </div>

        <div className="space-y-1.5">
          <label
            htmlFor={`note-${lot.id}`}
            className="block font-mono text-[10px] uppercase tracking-[0.18em] text-stone-500"
          >
            Catalogue note for publication
          </label>
          <textarea
            id={`note-${lot.id}`}
            rows={3}
            placeholder="Materials, technique, period, maker or author, marks and provenance."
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
            Reason for rejection or request for further information
          </label>
          <input
            id={`reject-${lot.id}`}
            type="text"
            placeholder="For example: please provide a clear photograph of any marks, signatures or labels and the acquisition date."
            value={rejectionReason}
            onChange={(e) => setRejectionReason(e.target.value)}
            className="w-full border border-stone-300 bg-white px-3 py-2 text-xs text-stone-950 focus:border-stone-700 focus:outline-none"
          />
        </div>

        {errorMsg && (
          <div role="alert" className="border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-900">
            {errorMsg}
          </div>
        )}

        {confirmation && (
          <p role="status" className="border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs text-emerald-950">
            {confirmation}
          </p>
        )}

        <div className="flex flex-wrap items-center gap-3 pt-1">
          <button
            type="button"
            disabled={processing !== null || reviewClosed}
            onClick={() => handleReview("approve")}
            className="bg-stone-950 px-5 py-2.5 text-xs font-medium text-stone-50 transition-colors hover:bg-stone-800 disabled:opacity-50"
          >
            {processing === "approve"
              ? "Publishing..."
              : "Approve and open for 7 days"}
          </button>

          <button
            type="button"
            disabled={processing !== null || reviewClosed}
            onClick={() => handleReview("reject")}
            className="border border-stone-300 bg-white px-4 py-2.5 text-xs font-medium text-stone-800 transition-colors hover:border-red-400 hover:text-red-900 disabled:opacity-50"
          >
            {processing === "reject"
              ? "Saving..."
              : "Reject / Request more information"}
          </button>
        </div>
      </div>
    </article>
  );
}
