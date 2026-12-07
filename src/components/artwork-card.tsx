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
  const displayedBid = isSold
    ? (lot.winningBidEur ?? lot.currentBidEur ?? lot.startingPriceEur)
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
              Lot {String(lot.lotNumber).padStart(2, "0")} · {lot.originCountry}
            </span>
            {isSold ? (
              <span className="rounded-full bg-stone-950 px-2 py-0.5 text-[9px] text-stone-50">
                Adjugé
              </span>
            ) : isUnsold ? (
              <span className="rounded-full bg-stone-100 px-2 py-0.5 text-[9px] text-stone-600">
                Clôturé · Non adjugé
              </span>
            ) : (
              <span>{lot.yearCreated}</span>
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
        </div>
      </div>

      <div className="mt-5 flex items-end justify-between border-t border-stone-100 pt-3">
        <div>
          <p className="font-mono text-[10px] uppercase tracking-wider text-stone-400">
            {isSold
              ? "Prix marteau"
              : isUnsold
                ? "Clôturé"
                : lot.currentBidEur !== null
                  ? "Enchère actuelle"
                  : "Mise à prix"}
          </p>
          <p className="font-serif text-xl font-medium text-stone-950">
            {formatEuro(displayedBid)}
          </p>
        </div>
        <div className="text-right">
          <p className="font-mono text-[10px] text-stone-500">
            Est. {formatEuro(lot.estimateLowEur)} – {formatEuro(lot.estimateHighEur)}
          </p>
          <p className="mt-0.5 font-mono text-[11px] text-stone-700">
            {lot.bidsCount} enchère{lot.bidsCount > 1 ? "s" : ""} →
          </p>
        </div>
      </div>
    </Link>
  );
}
