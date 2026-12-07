import { createPublicClient, getSupabaseConfigStatus } from "@/lib/supabase/config";
import { SEED_ARTWORKS, SEED_AUCTIONS, SEED_BIDS } from "@/lib/data/seed-catalog";
import type {
  ArtworkLot,
  ArtworkStatus,
  AuctionSale,
  AuctionStatus,
  BidEntry,
  CatalogMode,
  VisualPalette,
} from "@/types/catalog";

interface DbAuctionRow {
  id: string;
  slug: string;
  sale_number: number;
  title: string;
  subtitle: string;
  editorial_note: string;
  theme_tag: string;
  curator_name: string;
  curator_role: string;
  curator_location: string;
  cover_palette: string;
  status: string;
  starts_at: string;
  ends_at: string;
}

interface DbArtworkRow {
  id: string;
  slug: string;
  lot_number: number;
  auction_id: string | null;
  seller_id: string | null;
  seller_label: string;
  seller_location: string;
  curator_name: string;
  title: string;
  artist_name: string;
  artist_dates: string | null;
  origin_country: string;
  school_movement: string | null;
  year_created: string;
  medium: string;
  dimensions: string;
  condition_report: string;
  provenance: string;
  curator_note: string;
  visual_palette: string;
  image_urls: string[] | null;
  estimate_low_eur: number;
  estimate_high_eur: number;
  starting_price_eur: number;
  reserve_price_eur: number | null;
  current_bid_eur: number | null;
  bids_count: number;
  status: string;
  ends_at: string | null;
  winner_id: string | null;
  winning_bid_eur: number | null;
}

interface DbBidRow {
  id: string;
  artwork_id: string;
  bidder_label: string;
  amount_eur: number;
  created_at: string;
}

const VALID_PALETTES = new Set<VisualPalette>([
  "carpathian-ochre",
  "barbizon-moss",
  "bucharest-anemone",
  "salon-umber",
  "krakow-gold",
  "prague-twilight",
]);

function normalizePalette(value: string | null | undefined): VisualPalette {
  if (value && VALID_PALETTES.has(value as VisualPalette)) {
    return value as VisualPalette;
  }
  return "carpathian-ochre";
}

function mapAuctionRow(row: DbAuctionRow): AuctionSale {
  return {
    id: row.id,
    slug: row.slug,
    saleNumber: row.sale_number,
    title: row.title,
    subtitle: row.subtitle,
    editorialNote: row.editorial_note,
    themeTag: row.theme_tag,
    curatorName: row.curator_name,
    curatorRole: row.curator_role,
    curatorLocation: row.curator_location,
    coverPalette: normalizePalette(row.cover_palette),
    status: row.status as AuctionStatus,
    startsAt: row.starts_at,
    endsAt: row.ends_at,
  };
}

function mapArtworkRow(
  row: DbArtworkRow,
  auctionLookup: Map<string, AuctionSale>
): ArtworkLot {
  const parentAuction = row.auction_id ? auctionLookup.get(row.auction_id) : undefined;
  return {
    id: row.id,
    slug: row.slug,
    lotNumber: row.lot_number,
    auctionId: row.auction_id,
    auctionSlug: parentAuction?.slug ?? "de-barbizon-a-bucarest",
    auctionTitle: parentAuction?.title ?? "Vente thématique eyebrow",
    sellerId: row.seller_id,
    sellerLabel: row.seller_label,
    sellerLocation: row.seller_location,
    curatorName: row.curator_name,
    title: row.title,
    artistName: row.artist_name,
    artistDates: row.artist_dates,
    originCountry: row.origin_country,
    schoolMovement: row.school_movement,
    yearCreated: row.year_created,
    medium: row.medium,
    dimensions: row.dimensions,
    conditionReport: row.condition_report,
    provenance: row.provenance,
    curatorNote: row.curator_note,
    visualPalette: normalizePalette(row.visual_palette),
    imageUrls: row.image_urls ?? [],
    estimateLowEur: row.estimate_low_eur,
    estimateHighEur: row.estimate_high_eur,
    startingPriceEur: row.starting_price_eur,
    reservePriceEur: row.reserve_price_eur,
    currentBidEur: row.current_bid_eur,
    bidsCount: row.bids_count,
    status: row.status as ArtworkStatus,
    endsAt: row.ends_at,
    winnerId: row.winner_id,
    winningBidEur: row.winning_bid_eur,
  };
}

function mapBidRow(row: DbBidRow): BidEntry {
  return {
    id: row.id,
    artworkId: row.artwork_id,
    bidderLabel: row.bidder_label,
    amountEur: row.amount_eur,
    createdAt: row.created_at,
  };
}

/**
 * Format an integer euro amount in French spacing without decimals.
 */
export function formatEuro(amount: number): string {
  return `${new Intl.NumberFormat("fr-FR", {
    maximumFractionDigits: 0,
  }).format(amount)} €`;
}

/**
 * Deterministic UTC-based French closing schedule formatter safe for SSR.
 */
export function formatClosingSchedule(isoDate: string | null): string {
  if (!isoDate) return "Clôture à confirmer";
  const date = new Date(isoDate);
  if (Number.isNaN(date.getTime())) return "Clôture à confirmer";
  const formatted = new Intl.DateTimeFormat("fr-FR", {
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "Europe/Paris",
  }).format(date);
  return `Clôture le ${formatted} CET`;
}

/**
 * Compute minimum next valid bid matching public.place_bid SQL rules.
 */
export function getMinimumNextBid(lot: ArtworkLot): number {
  if (lot.currentBidEur === null) {
    return lot.startingPriceEur;
  }
  const increment = Math.max(50, Math.floor(lot.currentBidEur / 20));
  return lot.currentBidEur + increment;
}

export async function getHomeData(): Promise<{
  mode: CatalogMode;
  auctions: AuctionSale[];
  artworks: ArtworkLot[];
}> {
  const { configured } = getSupabaseConfigStatus();
  const supabase = createPublicClient();

  if (!configured || !supabase) {
    return {
      mode: "demo-local",
      auctions: SEED_AUCTIONS,
      artworks: SEED_ARTWORKS,
    };
  }

  try {
    const [{ data: auctionsData, error: auctionsErr }, { data: artworksData, error: artworksErr }] =
      await Promise.all([
        supabase
          .from("auctions")
          .select(
            "id, slug, sale_number, title, subtitle, editorial_note, theme_tag, curator_name, curator_role, curator_location, cover_palette, status, starts_at, ends_at"
          )
          .in("status", ["upcoming", "live", "ended"])
          .order("sale_number", { ascending: true }),
        supabase
          .from("artworks")
          .select(
            "id, slug, lot_number, auction_id, seller_id, seller_label, seller_location, curator_name, title, artist_name, artist_dates, origin_country, school_movement, year_created, medium, dimensions, condition_report, provenance, curator_note, visual_palette, image_urls, estimate_low_eur, estimate_high_eur, starting_price_eur, reserve_price_eur, current_bid_eur, bids_count, status, ends_at, winner_id, winning_bid_eur"
          )
          .in("status", ["approved", "active", "sold", "unsold"])
          .order("lot_number", { ascending: true }),
      ]);

    if (
      auctionsErr ||
      artworksErr ||
      !auctionsData ||
      !artworksData ||
      auctionsData.length === 0
    ) {
      return {
        mode: "seed-fallback",
        auctions: SEED_AUCTIONS,
        artworks: SEED_ARTWORKS,
      };
    }

    const auctions = (auctionsData as DbAuctionRow[]).map(mapAuctionRow);
    const auctionLookup = new Map(auctions.map((a) => [a.id, a]));
    const artworks = (artworksData as DbArtworkRow[]).map((row) =>
      mapArtworkRow(row, auctionLookup)
    );

    return {
      mode: "supabase",
      auctions,
      artworks: artworks.length > 0 ? artworks : SEED_ARTWORKS,
    };
  } catch {
    return {
      mode: "seed-fallback",
      auctions: SEED_AUCTIONS,
      artworks: SEED_ARTWORKS,
    };
  }
}

export async function getSaleWithLots(slug: string): Promise<{
  mode: CatalogMode;
  sale: AuctionSale | null;
  lots: ArtworkLot[];
}> {
  const { mode, auctions, artworks } = await getHomeData();
  const sale = auctions.find((a) => a.slug === slug) ?? null;

  if (!sale) {
    return { mode, sale: null, lots: [] };
  }

  const lots = artworks
    .filter((lot) => lot.auctionId === sale.id || lot.auctionSlug === sale.slug)
    .sort((a, b) => a.lotNumber - b.lotNumber);

  return { mode, sale, lots };
}

export async function getArtworkDetail(slug: string): Promise<{
  mode: CatalogMode;
  artwork: ArtworkLot | null;
  sale: AuctionSale | null;
  bids: BidEntry[];
  siblingLots: ArtworkLot[];
}> {
  const { mode, auctions, artworks } = await getHomeData();
  const artwork = artworks.find((lot) => lot.slug === slug) ?? null;

  if (!artwork) {
    return {
      mode,
      artwork: null,
      sale: null,
      bids: [],
      siblingLots: [],
    };
  }

  const sale =
    auctions.find(
      (a) => a.id === artwork.auctionId || a.slug === artwork.auctionSlug
    ) ?? null;

  const siblingLots = artworks
    .filter(
      (lot) =>
        lot.id !== artwork.id &&
        (lot.auctionId === artwork.auctionId ||
          lot.auctionSlug === artwork.auctionSlug)
    )
    .slice(0, 3);

  let bids: BidEntry[] = SEED_BIDS[artwork.id] ?? [];

  if (mode === "supabase") {
    const supabase = createPublicClient();
    if (supabase) {
      try {
        const { data: bidsData, error } = await supabase
          .from("bids")
          .select("id, artwork_id, bidder_label, amount_eur, created_at")
          .eq("artwork_id", artwork.id)
          .order("amount_eur", { ascending: false })
          .limit(20);

        if (!error && bidsData) {
          bids = (bidsData as DbBidRow[]).map(mapBidRow);
        }
      } catch {
        // Keep fallback bids if query fails
      }
    }
  }

  return {
    mode,
    artwork,
    sale,
    bids,
    siblingLots,
  };
}
