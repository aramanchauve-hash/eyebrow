"use client";

import Link from "next/link";
import { ArtworkPlate } from "@/components/artwork-plate";
import { formatClosingSchedule, formatEuro, isReferenceLot, isSeekingConsignment } from "@/lib/data/catalog";
import { getLotCategoryLabel } from "@/lib/lot-categories";
import { isLotAwaitingResult } from "@/lib/lot-expiry";
import { useClock } from "@/lib/use-clock";
import type { ArtworkLot } from "@/types/catalog";

interface ArtworkCardProps {
  lot: ArtworkLot;
}

export function ArtworkCard({ lot }: ArtworkCardProps) {
  const nowMs = useClock();
  const isReference = isReferenceLot(lot);
  const isSeeking = isSeekingConsignment(lot);
  const editorialCode = isSeeking ? lot.editorialCode : undefined;
  const isAwaitingResult = !isReference && isLotAwaitingResult(lot, nowMs);
  const isSold = lot.status === "sold";
  const acceptsOffers = isSold && Boolean(lot.ownerId) && lot.openToOffers === true;
  const isUnsold = lot.status === "unsold";
  const isPreparing = lot.status === "approved";
  const displayedBid = isSold
    ? (lot.lastSalePriceEur ?? lot.winningBidEur ?? lot.currentBidEur ?? lot.startingPriceEur)
    : (lot.currentBidEur ?? lot.startingPriceEur);

  return (
    <Link
      href={`/artworks/${lot.slug}`}
      className="group flex flex-col justify-between border border-stone-200/90 bg-white p-4 transition-all duration-200 hover:border-stone-400 hover:shadow-sm"
    >
      <div>
        {lot.imageUrls[0] && (
          <figure className="mb-4">
            <ArtworkPlate
              title={isSeeking ? `Model example of ${lot.title}` : lot.title}
              artistName={lot.artistName}
              palette={lot.visualPalette}
              imageUrls={lot.imageUrls}
              lotNumber={editorialCode ? undefined : lot.lotNumber}
              className="transition-transform duration-300 group-hover:scale-[1.01]"
            />
            {isSeeking && <figcaption className="mt-1 text-xs text-stone-600">Model example</figcaption>}
          </figure>
        )}

        <div className="space-y-1.5">
          <div className="flex items-center justify-between gap-2 font-mono text-[10px] uppercase tracking-[0.18em] text-stone-500">
            <span>
              {editorialCode ? "Request" : isReference ? "Ref." : "Lot"} {editorialCode ?? String(lot.lotNumber).padStart(2, "0")} · {getLotCategoryLabel(lot.category)}
            </span>
            {isSeeking ? (
              <span className="rounded-full bg-[#e6ede8] px-2 py-0.5 text-[9px] text-[#233c32]">
                Seeking consignment
              </span>
            ) : isReference ? (
              <span className="rounded-full bg-stone-100 px-2 py-0.5 text-[9px] text-stone-600">
                Reference entry
              </span>
            ) : isSold ? (
              <span className="rounded-full bg-stone-950 px-2 py-0.5 text-[9px] text-stone-50">
                {acceptsOffers ? "Open to offers" : "Sold"}
              </span>
            ) : isUnsold ? (
              <span className="rounded-full bg-stone-100 px-2 py-0.5 text-[9px] text-stone-600">
                Closed · Unsold
              </span>
            ) : isAwaitingResult ? (
              <span className="rounded-full bg-stone-100 px-2 py-0.5 text-[9px] text-stone-700">
                Awaiting result
              </span>
            ) : isPreparing ? (
              <span className="rounded-full bg-amber-50 px-2 py-0.5 text-[9px] text-amber-900">
                Coming soon
              </span>
            ) : null}
          </div>

          <h3 className="font-serif text-xl font-medium leading-snug text-stone-950">
            {lot.title}
          </h3>

          <p className="font-serif text-base italic leading-snug text-stone-700 group-hover:text-stone-950">
            {lot.artistName || "Creator or maker not recorded"}{lot.artistDates && ` (${lot.artistDates})`}
          </p>

          <p className="text-xs text-stone-500">
            {[lot.originCountry, lot.yearCreated].filter(Boolean).join(" · ")}
          </p>
          <p className="pt-1 text-xs text-stone-500">
            {[lot.medium, lot.dimensions].filter(Boolean).join(" · ")}
          </p>
          {isSold && lot.ownerUsername && (
            <p className="text-xs text-stone-600">Owned by @{lot.ownerUsername}{lot.ownerLocation && ` · ${lot.ownerLocation}`}</p>
          )}
        </div>
      </div>

      {isReference || isSeeking ? (
        <p className="mt-5 border-t border-stone-100 pt-3 font-mono text-[11px] text-stone-600">
          {isSeeking ? "View consignment request →" : "View reference →"}
        </p>
      ) : (
        <div className="mt-5 flex items-end justify-between border-t border-stone-100 pt-3">
          <div>
            <p className="font-mono text-[10px] uppercase tracking-wider text-stone-400">
              {isSold
                ? "Last sale price"
                : isUnsold
                  ? "Closed"
                  : isPreparing
                    ? "Indicative starting bid"
                    : isAwaitingResult && lot.currentBidEur !== null
                      ? "Last bid"
                      : lot.currentBidEur !== null
                        ? "Current bid"
                        : "Starting bid"}
            </p>
            <p className="font-serif text-xl font-medium text-stone-950">
              {formatEuro(displayedBid)}
            </p>
          </div>
          <div className="text-right">
            <p className="font-mono text-[10px] text-stone-500">
              {isPreparing ? "Indicative estimate" : "Est."}{" "}
              {formatEuro(lot.estimateLowEur)} – {formatEuro(lot.estimateHighEur)}
            </p>
            <p className="mt-0.5 font-mono text-[11px] text-stone-700">
              {isSold
                ? (acceptsOffers ? "Make an offer →" : "View ownership history →")
                : isPreparing
                ? "View lot →"
                : `${lot.bidsCount} bid${lot.bidsCount === 1 ? "" : "s"} →`}
            </p>
          </div>
        </div>
      )}
      {!isReference && !isSeeking && !isSold && !isUnsold && (
        <p className="mt-3 border-t border-stone-100 pt-3 font-mono text-[10px] text-stone-500">
          {isPreparing
            ? "Opening date to be confirmed"
            : isAwaitingResult
              ? "Bidding closed · Awaiting result"
              : formatClosingSchedule(lot.endsAt)}
        </p>
      )}
    </Link>
  );
}
