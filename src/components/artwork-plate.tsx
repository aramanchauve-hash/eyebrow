import type { VisualPalette } from "@/types/catalog";

export type PlateViewMode = "ensemble" | "detail" | "verso";

interface PaletteTheme {
  canvasBg: string;
  skyGradTop: string;
  skyGradBottom: string;
  horizonFill: string;
  accentFill: string;
  accentSecondary: string;
  inkStroke: string;
  waxSeal: string;
  versoNote: string;
}

const PALETTES: Record<VisualPalette, PaletteTheme> = {
  "carpathian-ochre": {
    canvasBg: "#e9dcc5",
    skyGradTop: "#f3ead9",
    skyGradBottom: "#d8be94",
    horizonFill: "#735a3c",
    accentFill: "#a86b3a",
    accentSecondary: "#4c5a3e",
    inkStroke: "#3e2f20",
    waxSeal: "#8c3024",
    versoNote: "Cachet à la cire « I. Cantacuzino · Bucarest 1924 » · Panneau acajou non parqueté",
  },
  "barbizon-moss": {
    canvasBg: "#d6d8d2",
    skyGradTop: "#e6e7e2",
    skyGradBottom: "#aeb4aa",
    horizonFill: "#464d43",
    accentFill: "#69715c",
    accentSecondary: "#323732",
    inkStroke: "#262a24",
    waxSeal: "#5a3d2b",
    versoNote: "Étiquette ancienne d'exposition « E. Pillat · Buzău » · Toile marouflée d'origine",
  },
  "bucharest-anemone": {
    canvasBg: "#cdc7be",
    skyGradTop: "#dbd5cc",
    skyGradBottom: "#b3aba0",
    horizonFill: "#4d3834",
    accentFill: "#9e2b36",
    accentSecondary: "#5d3b54",
    inkStroke: "#2d2122",
    waxSeal: "#7d222b",
    versoNote: "Étiquette manuscrite « Drouot 1968 · Lot 42 » · Carton gris préparé au verso",
  },
  "salon-umber": {
    canvasBg: "#ede3d2",
    skyGradTop: "#f6efe3",
    skyGradBottom: "#dfd0b6",
    horizonFill: "#5c4632",
    accentFill: "#86623e",
    accentSecondary: "#3c2e21",
    inkStroke: "#2c2015",
    waxSeal: "#733728",
    versoNote: "Marque de collectionneur à l'encre bleue · Filigrane papier vergé fin XIXᵉ",
  },
  "krakow-gold": {
    canvasBg: "#2c3430",
    skyGradTop: "#3f4b42",
    skyGradBottom: "#222925",
    horizonFill: "#c89f48",
    accentFill: "#deb963",
    accentSecondary: "#55715c",
    inkStroke: "#141815",
    waxSeal: "#9a6c27",
    versoNote: "Doublage japon ancien · Tampon d'atelier Cracovie c. 1901",
  },
  "prague-twilight": {
    canvasBg: "#2b3648",
    skyGradTop: "#44556d",
    skyGradBottom: "#1e2736",
    horizonFill: "#1a212d",
    accentFill: "#8a99ad",
    accentSecondary: "#5e6a56",
    inkStroke: "#101620",
    waxSeal: "#4a5368",
    versoNote: "Étiquette fragmentaire « SVU Mánes · Prague 1921 » · Carton d'époque",
  },
};

interface ArtworkPlateProps {
  title: string;
  artistName: string;
  palette: VisualPalette;
  imageUrls?: string[];
  view?: PlateViewMode;
  lotNumber?: number;
  aspect?: "landscape" | "portrait" | "square";
  className?: string;
}

export function ArtworkPlate({
  title,
  artistName,
  palette,
  imageUrls = [],
  view = "ensemble",
  lotNumber,
  aspect = "landscape",
  className = "",
}: ArtworkPlateProps) {
  const theme = PALETTES[palette] ?? PALETTES["carpathian-ochre"];
  const aspectClass =
    aspect === "portrait"
      ? "aspect-[3/4]"
      : aspect === "square"
        ? "aspect-square"
        : "aspect-[4/3]";

  const primaryImage = imageUrls[0];
  const detailImage = imageUrls[1];
  const versoImage = imageUrls[2];

  if (view === "verso") {
    return (
      <div
        className={`relative border border-stone-300 bg-[#ebe4d7] p-5 shadow-sm sm:p-7 ${className}`}
      >
        <div
          className={`relative flex ${aspectClass} w-full flex-col justify-between overflow-hidden border border-stone-400/70 bg-[#dfd5c3] p-6 text-stone-800`}
        >
          <div className="flex items-start justify-between gap-4 border-b border-stone-400/50 pb-3">
            <span className="font-mono text-[10px] uppercase tracking-[0.2em] text-stone-600">
              Verso · Archives &amp; Marques
            </span>
            {lotNumber !== undefined && (
              <span className="font-mono text-[11px] text-stone-700">
                LOT {String(lotNumber).padStart(2, "0")}
              </span>
            )}
          </div>

          {versoImage ? (
            <div className="relative my-3 flex-1 overflow-hidden border border-stone-400/50 bg-stone-200">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={versoImage}
                alt={`Verso — ${title} (${artistName})`}
                className="h-full w-full object-cover"
              />
            </div>
          ) : (
            <div className="my-auto flex flex-col items-center justify-center gap-5 text-center">
              <div
                className="flex h-16 w-16 items-center justify-center rounded-full border-2 border-white/40 font-serif text-xs uppercase tracking-widest text-stone-100 shadow-inner"
                style={{ backgroundColor: theme.waxSeal }}
              >
                Cachet
              </div>
              <div className="max-w-sm border border-stone-500/40 bg-[#f6f1e6] px-4 py-3 shadow-xs">
                <p className="font-mono text-[10px] uppercase tracking-widest text-stone-500">
                  Étiquette ancienne relevée
                </p>
                <p className="mt-1 font-serif text-base italic text-stone-900">
                  {theme.versoNote}
                </p>
              </div>
            </div>
          )}

          <div className="flex items-center justify-between border-t border-stone-400/50 pt-3 font-mono text-[10px] text-stone-600">
            <span>{artistName}</span>
            <span>Dossier de provenance vérifié</span>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div
      className={`relative border border-stone-300/90 bg-[#f1ede4] p-4 shadow-sm sm:p-6 ${className}`}
    >
      {/* Inner museum passe-partout bevel */}
      <div className="border border-stone-300 bg-[#f7f4ed] p-2.5 sm:p-3.5">
        <div
          className={`relative ${aspectClass} w-full overflow-hidden border border-stone-700/20`}
          style={{ backgroundColor: theme.canvasBg }}
        >
          {view === "detail" && detailImage ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={detailImage}
              alt={`Détail — ${title} (${artistName})`}
              className="h-full w-full object-cover"
            />
          ) : primaryImage ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={primaryImage}
              alt={`${title} — ${artistName}`}
              className={`h-full w-full object-cover transition-transform duration-500 ${
                view === "detail" ? "scale-150" : "scale-100"
              }`}
            />
          ) : (
            <svg
              viewBox="0 0 400 300"
              preserveAspectRatio="xMidYMid slice"
              aria-label={`Planche d'atelier pour ${title} de ${artistName}`}
              className={`h-full w-full transition-transform duration-500 ${
                view === "detail" ? "scale-150 origin-[55%_45%]" : "scale-100"
              }`}
            >
              <defs>
                <linearGradient
                  id={`sky-${palette}-${view}`}
                  x1="0"
                  y1="0"
                  x2="0"
                  y2="1"
                >
                  <stop offset="0%" stopColor={theme.skyGradTop} />
                  <stop offset="100%" stopColor={theme.skyGradBottom} />
                </linearGradient>
                <filter id={`grain-${palette}-${view}`}>
                  <feTurbulence
                    type="fractalNoise"
                    baseFrequency="0.75"
                    numOctaves="2"
                    stitchTiles="stitch"
                  />
                  <feColorMatrix type="saturate" values="0" />
                  <feComponentTransfer>
                    <feFuncA type="table" tableValues="0 0.09" />
                  </feComponentTransfer>
                </filter>
              </defs>

              <rect
                width="400"
                height="300"
                fill={`url(#sky-${palette}-${view})`}
              />

              {/* Painterly composition matching the school/palette */}
              {palette === "bucharest-anemone" ? (
                <>
                  <rect
                    x="0"
                    y="215"
                    width="400"
                    height="85"
                    fill={theme.horizonFill}
                    opacity="0.82"
                  />
                  <ellipse
                    cx="200"
                    cy="210"
                    rx="44"
                    ry="52"
                    fill="#7d533d"
                  />
                  <ellipse
                    cx="200"
                    cy="168"
                    rx="32"
                    ry="10"
                    fill="#5c3b2a"
                  />
                  <circle cx="170" cy="130" r="24" fill={theme.accentFill} />
                  <circle cx="212" cy="112" r="26" fill={theme.accentFill} opacity="0.92" />
                  <circle cx="238" cy="142" r="22" fill={theme.accentSecondary} />
                  <circle cx="188" cy="148" r="20" fill={theme.accentSecondary} opacity="0.88" />
                  <circle cx="198" cy="122" r="14" fill="#d86f6a" opacity="0.7" />
                  <circle cx="170" cy="130" r="5" fill={theme.inkStroke} />
                  <circle cx="212" cy="112" r="5" fill={theme.inkStroke} />
                  <circle cx="238" cy="142" r="4" fill={theme.inkStroke} />
                </>
              ) : palette === "krakow-gold" ? (
                <>
                  <path
                    d="M0 300 L0 120 Q200 40 400 120 L400 300 Z"
                    fill={theme.accentSecondary}
                    opacity="0.45"
                  />
                  <circle
                    cx="200"
                    cy="115"
                    r="58"
                    fill="none"
                    stroke={theme.accentFill}
                    strokeWidth="3"
                    opacity="0.85"
                  />
                  <path
                    d="M200 58 C235 90 250 155 200 248 C150 155 165 90 200 58 Z"
                    fill={theme.horizonFill}
                    opacity="0.72"
                  />
                  <path
                    d="M95 165 Q160 110 200 148 Q240 110 305 165"
                    fill="none"
                    stroke={theme.accentFill}
                    strokeWidth="2.5"
                  />
                </>
              ) : (
                <>
                  <path
                    d="M0 185 Q95 160 190 178 T400 168 L400 300 L0 300 Z"
                    fill={theme.accentSecondary}
                    opacity="0.78"
                  />
                  <path
                    d="M0 210 Q140 192 260 212 T400 202 L400 300 L0 300 Z"
                    fill={theme.horizonFill}
                    opacity="0.92"
                  />
                  <path
                    d="M150 300 Q195 245 235 206 Q248 242 290 300 Z"
                    fill={theme.accentFill}
                    opacity="0.55"
                  />
                  <circle
                    cx="295"
                    cy="88"
                    r="26"
                    fill={theme.skyGradTop}
                    opacity="0.65"
                  />
                  <path
                    d="M62 215 L68 110 M84 218 L92 128 M322 210 L316 116"
                    stroke={theme.inkStroke}
                    strokeWidth="3"
                    opacity="0.55"
                    strokeLinecap="round"
                  />
                </>
              )}

              {/* Subtle canvas/paper texture overlay */}
              <rect
                width="400"
                height="300"
                filter={`url(#grain-${palette}-${view})`}
              />
            </svg>
          )}

          {view === "detail" && (
            <span className="absolute bottom-3 left-3 bg-stone-950/75 px-2.5 py-1 font-mono text-[10px] uppercase tracking-widest text-stone-100">
              Macro · Touche &amp; matière
            </span>
          )}
        </div>
      </div>
    </div>
  );
}
