import { createPublicClient, getSupabaseConfigStatus } from "@/lib/supabase/config";
import { SEED_ARTWORKS, SEED_BIDS } from "@/lib/data/seed-catalog";
import { SCANDINAVIAN_CONSIGNMENT_CALLS } from "@/lib/data/scandinavian-designs";
import { ARCHIVAL_CLOTHING_CALLS } from "@/lib/data/archival-clothing";
import { DESIGNER_BAG_CALLS } from "@/lib/data/designer-bags";
import { isLotCategory, type LotCategory } from "@/lib/lot-categories";
import { translateSystemLabel } from "@/lib/system-labels";
import type {
  ArtworkLot,
  ArtworkStatus,
  BidEntry,
  CatalogMode,
  OwnershipEventEntry,
  OwnershipEventType,
  PublicCollectorProfile,
  VisualPalette,
} from "@/types/catalog";

interface DbArtworkRow {
  id: string;
  category?: string | null;
  slug: string;
  lot_number: number;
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
  opened_at?: string | null;
  ends_at: string | null;
  winner_id: string | null;
  winning_bid_eur: number | null;
  owner_id?: string | null;
  open_to_offers?: boolean;
  last_sale_price_eur?: number | null;
  auction_round?: number;
}

interface DbProfileMiniRow {
  id: string;
  username: string | null;
  display_name: string;
  location: string | null;
}

interface DbPublicProfileRow extends DbProfileMiniRow {
  bio: string | null;
  reputation_score: number;
  role: string;
}

interface DbOwnershipEventRow {
  id: string;
  artwork_id: string;
  event_type: string;
  from_user_id: string | null;
  to_user_id: string | null;
  price_eur: number | null;
  note: string | null;
  created_at: string;
}

interface DbBidRow {
  id: string;
  artwork_id: string;
  bidder_label: string;
  auction_round?: number;
  amount_eur: number;
  created_at: string;
}

const LEGACY_ARTWORK_FIELDS =
  "id, slug, lot_number, seller_id, seller_label, seller_location, curator_name, title, artist_name, artist_dates, origin_country, school_movement, year_created, medium, dimensions, condition_report, provenance, curator_note, visual_palette, image_urls, estimate_low_eur, estimate_high_eur, starting_price_eur, reserve_price_eur, current_bid_eur, bids_count, status, ends_at, winner_id, winning_bid_eur";
const seededCategories = new Map<string, LotCategory>(
  SEED_ARTWORKS.map((lot) => [lot.slug, lot.category])
);
const consignmentSlugs = new Set(SCANDINAVIAN_CONSIGNMENT_CALLS.map((lot) => lot.slug));
const fashionImports = [
  { batch: "archival-clothing-01", requests: ARCHIVAL_CLOTHING_CALLS },
  { batch: "designer-bags-01", requests: DESIGNER_BAG_CALLS },
];

function missingCatalogueRelation(error: { code: string; message: string } | null, relation: string): boolean {
  if (!error) return false;
  if (error.code === "42P01") {
    return /relation ["'](?:public\.)?(\w+)["'] does not exist/i.exec(error.message)?.[1] === relation;
  }
  if (error.code === "PGRST205") {
    return /could not find the table ['"]public\.(\w+)['"] in the schema cache/i.exec(error.message)?.[1] === relation;
  }
  return false;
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

function missingColumn(error: { code: string; message: string } | null, column: string): boolean {
  return !!error && ["42703", "PGRST204"].includes(error.code) && error.message.includes(column);
}

function mapArtworkRow(row: DbArtworkRow, ownerLookup: Map<string, DbProfileMiniRow>): ArtworkLot {
  const owner = row.owner_id ? ownerLookup.get(row.owner_id) : undefined;
  // Keep lots stored under retired categories discoverable in Curiosities.
  const category = row.category === "objects" || row.category === "memorabilia"
    ? "curiosities"
    : (row.category ?? seededCategories.get(row.slug));
  return {
    id: row.id,
    category: isLotCategory(category) ? category : "other",
    slug: row.slug,
    lotNumber: row.lot_number,
    sellerId: row.seller_id,
    sellerLabel: translateSystemLabel(row.seller_label),
    sellerLocation: row.seller_location,
    curatorName: translateSystemLabel(row.curator_name),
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
    // Undefined identifies a pre-0018 schema; null is a migrated legacy auction.
    openedAt: row.opened_at,
    endsAt: row.ends_at,
    winnerId: row.winner_id,
    winningBidEur: row.winning_bid_eur,
    ownerId: row.owner_id ?? null,
    ownerName: owner?.display_name ?? null,
    ownerUsername: owner?.username ?? null,
    ownerLocation: owner?.location ?? null,
    openToOffers: Boolean(row.owner_id) && row.open_to_offers === true,
    lastSalePriceEur: row.last_sale_price_eur ?? row.winning_bid_eur,
    auctionRound: row.auction_round ?? 1,
  };
}

function mapBidRow(row: DbBidRow): BidEntry {
  return {
    id: row.id,
    artworkId: row.artwork_id,
    bidderLabel: translateSystemLabel(row.bidder_label),
    auctionRound: row.auction_round ?? 1,
    amountEur: row.amount_eur,
    createdAt: row.created_at,
  };
}

export function isReferenceLot(lot: ArtworkLot): boolean {
  return lot.status === "approved" && lot.sellerId == null
    && translateSystemLabel(lot.sellerLabel) === "Reference entry · No consignment";
}

export function isSeekingConsignment(lot: ArtworkLot): boolean {
  return lot.status === "approved" && lot.sellerId === null && lot.sellerLabel === "Seeking consignment";
}

export function hasCataloguePrice(lot: ArtworkLot): boolean {
  return !isReferenceLot(lot) && !isSeekingConsignment(lot);
}

const euroFormatter = new Intl.NumberFormat("en-GB", {
  style: "currency",
  currency: "EUR",
  minimumFractionDigits: 0,
  maximumFractionDigits: 0,
});

export function formatEuro(amount: number): string {
  return euroFormatter.format(amount);
}

const closingFormatter = new Intl.DateTimeFormat("en-GB", {
  day: "numeric",
  month: "short",
  hour: "2-digit",
  minute: "2-digit",
  timeZone: "Europe/Paris",
});

export function formatClosingSchedule(isoDate: string | null): string {
  const timestamp = isoDate ? Date.parse(isoDate) : NaN;
  if (!Number.isFinite(timestamp)) return "Closing time to be confirmed";
  return `Closes ${closingFormatter.format(timestamp)} (Paris time)`;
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
  artworks: ArtworkLot[];
}> {
  const { configured } = getSupabaseConfigStatus();
  const supabase = createPublicClient();

  if (!configured || !supabase) {
    return {
      mode: "demo-local",
      artworks: SEED_ARTWORKS,
    };
  }

  try {
    const fetchLots = (fields: string) => supabase
      .from("artworks")
      .select(fields)
      .in("status", ["approved", "active", "sold", "unsold"])
      .order("lot_number", { ascending: true })
      .overrideTypes<DbArtworkRow[], { merge: false }>();

    const optionalFields = ["category", "opened_at", "owner_id", "open_to_offers", "last_sale_price_eur", "auction_round"];
    const fields = [...optionalFields];
    let result = await fetchLots(`${LEGACY_ARTWORK_FIELDS}, ${fields.join(", ")}`);
    // Remove only a diagnosed missing column; keep every feature the database supports.
    for (let attempt = 0; attempt < optionalFields.length && result.error; attempt++) {
      const missing = fields.find((field) => missingColumn(result.error, field));
      if (!missing) break;
      fields.splice(fields.indexOf(missing), 1);
      result = await fetchLots([LEGACY_ARTWORK_FIELDS, ...fields].join(", "));
    }
    const { data: artworksData, error: artworksErr } = result;

    if (artworksErr || !artworksData) {
      return {
        mode: "seed-fallback",
        artworks: SEED_ARTWORKS,
      };
    }

    const ownerIds = artworksData.flatMap((row) => row.owner_id ? [row.owner_id] : []);
    const ownerLookup = await getProfileLookup(Array.from(new Set(ownerIds)));
    const artworks = artworksData.map((row) => mapArtworkRow(row, ownerLookup));

    // A published reserved slug establishes DB authority for the whole series,
    // including other requests an editor may have individually withdrawn.
    if (!artworks.some((lot) => consignmentSlugs.has(lot.slug))) {
      try {
        const { error } = await supabase.from("catalogue_consignment_requests").select("id").limit(0);
        // The installed view also establishes authority when every call has
        // been withdrawn. Permission, network and other errors never republish.
        if (missingCatalogueRelation(error, "catalogue_consignment_requests")) artworks.push(...SCANDINAVIAN_CONSIGNMENT_CALLS);
      } catch {
        // Keep the successful real inventory query intact on a failed check.
      }
    }

    const publishedSlugs = new Set(artworks.map((lot) => lot.slug));
    const missingImports = fashionImports.filter(({ requests }) =>
      !requests.some((request) => publishedSlugs.has(request.slug))
    );
    if (missingImports.length > 0) {
      try {
        const { data, error } = await supabase.from("catalogue_imports")
          .select("batch").in("batch", missingImports.map(({ batch }) => batch));
        // A receipt survives even if editors withdraw every request in a batch.
        if (data || missingCatalogueRelation(error, "catalogue_imports")) {
          for (const { batch, requests } of missingImports) {
            if (!data?.some((receipt) => receipt.batch === batch)) artworks.push(...requests);
          }
        }
      } catch {
        // Keep real inventory visible when the import state cannot be confirmed.
      }
    }

    return {
      mode: "supabase",
      artworks,
    };
  } catch {
    return {
      mode: "seed-fallback",
      artworks: SEED_ARTWORKS,
    };
  }
}


async function getProfileLookup(ids: string[]): Promise<Map<string, DbProfileMiniRow>> {
  const profiles = new Map<string, DbProfileMiniRow>();
  if (ids.length === 0) return profiles;
  const supabase = createPublicClient();
  if (!supabase) return profiles;
  try {
    const { data, error } = await supabase
      .from("profiles")
      .select("id, username, display_name, location")
      .in("id", ids);
    if (!error && data) {
      for (const profile of data as DbProfileMiniRow[]) profiles.set(profile.id, profile);
    }
  } catch {
    // Missing public profile information must not hide otherwise readable lots.
  }
  return profiles;
}

export async function getArtworkDetail(slug: string): Promise<{
  mode: CatalogMode;
  artwork: ArtworkLot | null;
  bids: BidEntry[];
  ownershipEvents: OwnershipEventEntry[];
  otherLots: ArtworkLot[];
}> {
  const { mode, artworks } = await getHomeData();
  const artwork = artworks.find((lot) => lot.slug === slug) ?? null;
  if (!artwork) return { mode, artwork: null, bids: [], ownershipEvents: [], otherLots: [] };

  const otherLots = artworks
    .filter((lot) => lot.id !== artwork.id)
    .sort((a, b) =>
      Number(b.category === artwork.category) - Number(a.category === artwork.category) ||
      Number(isReferenceLot(b) === isReferenceLot(artwork)) - Number(isReferenceLot(a) === isReferenceLot(artwork))
    )
    .slice(0, 3);
  if (artwork.editorialCode) {
    return { mode, artwork, bids: [], ownershipEvents: [], otherLots };
  }
  const round = artwork.auctionRound ?? 1;
  let bids = mode === "supabase" ? [] : (SEED_BIDS[artwork.id] ?? [])
    .filter((bid) => (bid.auctionRound ?? 1) === round);
  let ownershipEvents: OwnershipEventEntry[] = [];
  const supabase = mode === "supabase" ? createPublicClient() : null;

  if (supabase) {
    const loadBids = async (): Promise<BidEntry[]> => {
      const fields = "id, artwork_id, bidder_label, amount_eur, created_at";
      const query = (withRound: boolean) => {
        let request = supabase.from("bids")
          .select(withRound ? `${fields}, auction_round` : fields)
          .eq("artwork_id", artwork.id);
        if (withRound) request = request.eq("auction_round", round);
        return request.order("amount_eur", { ascending: false }).limit(20)
          .overrideTypes<DbBidRow[], { merge: false }>();
      };
      let result = await query(true);
      // A pre-marketplace database has only the original round. Never mix older
      // bids into a later round when round-aware history is unavailable.
      if (round === 1 && missingColumn(result.error, "auction_round")) result = await query(false);
      return !result.error && result.data ? result.data.map(mapBidRow) : [];
    };
    const loadOwnershipEvents = async (): Promise<OwnershipEventEntry[]> => {
      const { data, error } = await supabase.from("ownership_events")
        .select("id, artwork_id, event_type, from_user_id, to_user_id, price_eur, note, created_at")
        .eq("artwork_id", artwork.id)
        .order("created_at", { ascending: false }).limit(20);
      if (error || !data) return [];
      const rows = data as DbOwnershipEventRow[];
      const ids = Array.from(new Set(rows.flatMap((event) => [event.from_user_id, event.to_user_id])
        .filter((id): id is string => Boolean(id))));
      const actors = await getProfileLookup(ids);
      return rows.map((event) => {
        const from = event.from_user_id ? actors.get(event.from_user_id) : undefined;
        const to = event.to_user_id ? actors.get(event.to_user_id) : undefined;
        return {
          id: event.id,
          artworkId: event.artwork_id,
          eventType: event.event_type as OwnershipEventType,
          fromUserId: event.from_user_id,
          fromUserName: from?.display_name ?? null,
          fromUsername: from?.username ?? null,
          toUserId: event.to_user_id,
          toUserName: to?.display_name ?? null,
          toUsername: to?.username ?? null,
          priceEur: event.price_eur,
          note: event.note ? translateSystemLabel(event.note) : null,
          createdAt: event.created_at,
        };
      });
    };
    const [bidResult, eventResult] = await Promise.allSettled([loadBids(), loadOwnershipEvents()]);
    if (bidResult.status === "fulfilled") bids = bidResult.value;
    if (eventResult.status === "fulfilled") ownershipEvents = eventResult.value;
  }

  return { mode, artwork, bids, ownershipEvents, otherLots };
}
export async function getCollectionsDirectory(): Promise<{
  mode: CatalogMode;
  collectors: PublicCollectorProfile[];
  openOfferPieces: ArtworkLot[];
}> {
  const { mode, artworks } = await getHomeData();
  const ownedPieces = artworks.filter(
    (lot) => lot.status === "sold" && Boolean(lot.ownerId)
  );
  const openOfferPieces = ownedPieces.filter(
    (lot) => lot.openToOffers === true
  );

  if (mode !== "supabase") {
    return {
      mode,
      collectors: [],
      openOfferPieces,
    };
  }

  const supabase = createPublicClient();
  if (!supabase) {
    return {
      mode,
      collectors: [],
      openOfferPieces,
    };
  }

  try {
    const { data: profilesData, error } = await supabase
      .from("profiles")
      .select("id, username, display_name, bio, location, reputation_score, role")
      .order("reputation_score", { ascending: false })
      .order("created_at", { ascending: true });

    if (error || !profilesData) {
      return { mode, collectors: [], openOfferPieces };
    }

    const collectors: PublicCollectorProfile[] = (
      profilesData as DbPublicProfileRow[]
    )
      .filter((profile) => Boolean(profile.username))
      .map((profile) => {
        const pieces = ownedPieces.filter((lot) => lot.ownerId === profile.id);
        return {
          id: profile.id,
          username: profile.username as string,
          displayName: profile.display_name,
          bio: profile.bio,
          location: profile.location,
          reputationScore: profile.reputation_score,
          role: profile.role,
          ownedCount: pieces.length,
          openToOffersCount: pieces.filter((lot) => lot.openToOffers === true)
            .length,
          previewPieces: pieces.slice(0, 3),
        };
      });

    return {
      mode,
      collectors,
      openOfferPieces,
    };
  } catch {
    return { mode, collectors: [], openOfferPieces };
  }
}

export async function getPublicProfileByHandle(handle: string): Promise<{
  mode: CatalogMode;
  profile: PublicCollectorProfile | null;
  ownedPieces: ArtworkLot[];
  activeListings: ArtworkLot[];
}> {
  const { mode, artworks } = await getHomeData();
  if (mode !== "supabase") {
    return {
      mode,
      profile: null,
      ownedPieces: [],
      activeListings: [],
    };
  }

  const supabase = createPublicClient();
  if (!supabase) {
    return {
      mode,
      profile: null,
      ownedPieces: [],
      activeListings: [],
    };
  }

  try {
    const cleanHandle = decodeURIComponent(handle).trim().toLowerCase();
    const { data: profileRow, error } = await supabase
      .from("profiles")
      .select("id, username, display_name, bio, location, reputation_score, role")
      .eq("username", cleanHandle)
      .maybeSingle();

    if (error || !profileRow) {
      return {
        mode,
        profile: null,
        ownedPieces: [],
        activeListings: [],
      };
    }

    const row = profileRow as DbPublicProfileRow;
    const ownedPieces = artworks.filter(
      (lot) => lot.status === "sold" && lot.ownerId === row.id
    );
    const activeListings = artworks.filter(
      (lot) => lot.status === "active" && lot.sellerId === row.id
    );

    const profile: PublicCollectorProfile = {
      id: row.id,
      username: row.username ?? cleanHandle,
      displayName: row.display_name,
      bio: row.bio,
      location: row.location,
      reputationScore: row.reputation_score,
      role: row.role,
      ownedCount: ownedPieces.length,
      openToOffersCount: ownedPieces.filter((lot) => lot.openToOffers === true)
        .length,
      previewPieces: ownedPieces.slice(0, 3),
    };

    return {
      mode,
      profile,
      ownedPieces,
      activeListings,
    };
  } catch {
    return {
      mode,
      profile: null,
      ownedPieces: [],
      activeListings: [],
    };
  }
}
