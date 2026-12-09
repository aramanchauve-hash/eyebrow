import type { VisualPalette } from "@/types/catalog";

export type PlateViewMode = "ensemble" | "detail" | "verso";

interface ArtworkPlateProps {
  title: string;
  artistName: string;
  palette: VisualPalette;
  imageUrls?: string[];
  imageIndex?: number;
  view?: PlateViewMode;
  lotNumber?: number;
  aspect?: "landscape" | "portrait" | "square";
  className?: string;
}

export function ArtworkPlate({
  title,
  artistName,
  imageUrls = [],
  imageIndex,
  view = "ensemble",
  lotNumber,
  aspect = "landscape",
  className = "",
}: ArtworkPlateProps) {
  const aspectClass =
    aspect === "portrait"
      ? "aspect-[3/4]"
      : aspect === "square"
        ? "aspect-square"
        : "aspect-[4/3]";
  const selectedIndex = imageIndex ?? (view === "detail" ? 1 : view === "verso" ? 2 : 0);
  const photograph = imageUrls[selectedIndex];

  return (
    <div
      className={`relative ${aspectClass} w-full overflow-hidden border border-stone-200 bg-stone-100 ${className}`}
    >
      {photograph ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={photograph}
          alt={`${title}${artistName ? ` — ${artistName}` : ""}, photograph ${selectedIndex + 1}`}
          loading="lazy"
          decoding="async"
          className="h-full w-full object-contain"
        />
      ) : (
        <div className="flex h-full flex-col items-center justify-center gap-3 px-6 text-center text-stone-500">
          <span className="font-mono text-[10px] uppercase tracking-[0.18em]">
            {lotNumber !== undefined
              ? `Lot ${String(lotNumber).padStart(2, "0")}`
              : "Piece preview"}
          </span>
          <p className="font-serif text-xl text-stone-700">{title}</p>
          <p className="text-xs">Photograph unavailable</p>
        </div>
      )}
    </div>
  );
}
