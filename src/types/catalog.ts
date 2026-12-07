export type VisualPalette =
  | "carpathian-ochre"
  | "barbizon-moss"
  | "bucharest-anemone"
  | "salon-umber"
  | "krakow-gold"
  | "prague-twilight";

export type AuctionStatus = "draft" | "upcoming" | "live" | "ended";

export type ArtworkStatus =
  | "pending_curation"
  | "approved"
  | "rejected"
  | "active"
  | "sold"
  | "unsold";

export type CatalogMode = "supabase" | "seed-fallback" | "demo-local";

export interface AuctionSale {
  id: string;
  slug: string;
  saleNumber: number;
  title: string;
  subtitle: string;
  editorialNote: string;
  themeTag: string;
  curatorName: string;
  curatorRole: string;
  curatorLocation: string;
  coverPalette: VisualPalette;
  status: AuctionStatus;
  startsAt: string;
  endsAt: string;
}

export interface ArtworkLot {
  id: string;
  slug: string;
  lotNumber: number;
  auctionId: string | null;
  auctionSlug: string;
  auctionTitle: string;
  sellerId?: string | null;
  sellerLabel: string;
  sellerLocation: string;
  curatorName: string;
  title: string;
  artistName: string;
  artistDates: string | null;
  originCountry: string;
  schoolMovement: string | null;
  yearCreated: string;
  medium: string;
  dimensions: string;
  conditionReport: string;
  provenance: string;
  curatorNote: string;
  visualPalette: VisualPalette;
  imageUrls: string[];
  estimateLowEur: number;
  estimateHighEur: number;
  startingPriceEur: number;
  reservePriceEur: number | null;
  currentBidEur: number | null;
  bidsCount: number;
  status: ArtworkStatus;
  endsAt: string | null;
  winnerId?: string | null;
  winningBidEur?: number | null;
}

export interface BidEntry {
  id: string;
  artworkId: string;
  bidderLabel: string;
  amountEur: number;
  createdAt: string;
}
