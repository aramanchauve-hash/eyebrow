import Link from "next/link";
import { ArtworkPlate } from "@/components/artwork-plate";
import { formatEuro } from "@/lib/data/catalog";
import type { ArtworkLot } from "@/types/catalog";

interface ArtworkCardProps {
  lot: ArtworkLot;
}

export function ArtworkCard({ lot }: ArtworkCardProps) {
  const isSold = lot.status === "sold";
  const isUnsold = lot.status === "unsold";
  const isOpenToOffers = isSold && lot.openToOffers !== false;
  const displayedBid = isSold
    ? (lot.lastSalePriceEur ?? lot.winningBidEur ?? lot.currentBidEur ?? lot.startingPriceEur)
    : (lot.currentBidEur ?? lot.startingPriceEur);

  return (
    <Link
      href={`/artworks/${lot.slug}`}
      className="group flex flex-col justify-between border border-stone-200/90 bg-white p-4 transition-all duration-200 hover:border-stone-400 hover:shadow-sm"
    >
      <div>
        <ArtworkPlate
          title={lot.title}
          artistName={lot.artistName}
          palette={lot.visualPalette}
          imageUrls={lot.imageUrls}
          lotNumber={lot.lotNumber}
          className="transition-transform duration-300 group-hover:scale-[1.01]"
        />

        <div className="mt-4 space-y-1.5">
          <div className="flex items-center justify-between gap-2 font-mono text-[10px] uppercase tracking-[0.18em] text-stone-500">
            <span>
              Pièce {String(lot.lotNumber).padStart(2, "0")} · {lot.originCountry}
            </span>
            {isSold ? (
              <span
                className={
                  isOpenToOffers
                    ? "rounded-full border border-emerald-700/30 bg-emerald-50 px-2 py-0.5 text-[9px] text-emerald-900"
                    : "rounded-full bg-stone-950 px-2 py-0.5 text-[9px] text-stone-50"
                }
              >
                {isOpenToOffers ? "En collection · Offres" : "En collection"}
              </span>
            ) : isUnsold ? (
              <span className="rounded-full bg-stone-100 px-2 py-0.5 text-[9px] text-stone-600">
                Clôturé · Non cédé
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2 py-0.5 text-[9px] text-amber-900">
                <span className="h-1.5 w-1.5 rounded-full bg-amber-600" />
                Enchère live
              </span>
            )}
          </div>

          <h3 className="font-serif text-xl font-medium leading-snug text-stone-950">
            {lot.artistName}
            {lot.artistDates && (
              <span className="ml-1.5 text-sm font-normal text-stone-500">
                ({lot.artistDates})
              </span>
            )}
          </h3>

          <p className="font-serif text-base italic leading-snug text-stone-700 group-hover:text-stone-950">
            {lot.title}
          </p>

          <p className="pt-1 text-xs text-stone-500">
            {lot.medium} · {lot.dimensions}
          </p>

          {isSold && lot.ownerUsername && (
            <p className="font-mono text-[10px] tracking-wide text-stone-600">
              Chez @{lot.ownerUsername}
              {lot.ownerLocation ? ` · ${lot.ownerLocation}` : ""}
            </p>
          )}
        </div>
      </div>

      <div className="mt-5 flex items-end justify-between border-t border-stone-100 pt-3">
        <div>
          <p className="font-mono text-[10px] uppercase tracking-wider text-stone-400">
            {isSold
              ? "Dernier prix"
              : isUnsold
                ? "Clôturé"
                : lot.currentBidEur !== null
                  ? "Enchère actuelle"
                  : "Prix de départ"}
          </p>
          <p className="font-serif text-xl font-medium text-stone-950">
            {formatEuro(displayedBid)}
          </p>
        </div>
        <div className="text-right">
          <p className="font-mono text-[10px] text-stone-500">
            Est. {formatEuro(lot.estimateLowEur)} – {formatEuro(lot.estimateHighEur)}
          </p>
          <p
            className={
              isOpenToOffers
                ? "mt-0.5 font-mono text-[11px] font-medium text-emerald-800"
                : "mt-0.5 font-mono text-[11px] text-stone-700"
            }
          >
            {isOpenToOffers
              ? "Proposer un rachat →"
              : isSold
                ? "Voir la trajectoire →"
                : `${lot.bidsCount} enchère${lot.bidsCount > 1 ? "s" : ""} →`}
          </p>
        </div>
      </div>
    </Link>
  );
}
