import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { ArtworkCard } from "@/components/artwork-card";
import { ArtworkStage } from "@/components/artwork-stage";
import { BidPanel } from "@/components/bid-panel";
import { SellerInvitation } from "@/components/seller-invitation";
import { scandinavianDesigns } from "@/lib/data/scandinavian-designs";
import { archivalClothingDesigns } from "@/lib/data/archival-clothing";
import designerBags from "@/lib/data/designer-bags.json";
import { formatEuro, getArtworkDetail, isReferenceLot, isSeekingConsignment } from "@/lib/data/catalog";
import { getSupabaseConfigStatus } from "@/lib/supabase/config";
import { getLotCategoryLabel } from "@/lib/lot-categories";
import type { OwnershipEventType } from "@/types/catalog";
import furnitureCredits from "../../../../public/furniture/credits.json";
import objectCredits from "../../../../public/objects/credits.json";

const consignmentDesigns = [...scandinavianDesigns, ...archivalClothingDesigns, ...designerBags];

const ownershipEventLabels: Record<OwnershipEventType, string> = {
  consigned: "Consigned for auction",
  auction_won: "Won at auction",
  buyout_accepted: "Sold by direct offer",
  relisted: "Relisted for auction",
};

const ownershipDate = new Intl.DateTimeFormat("en-GB", {
  day: "numeric", month: "short", year: "numeric", timeZone: "Europe/Paris",
});

function ArtworkSkeleton() {
  return (
    <div className="mx-auto max-w-6xl space-y-8 px-6 py-12 sm:px-10">
      <div className="h-4 w-64 animate-pulse bg-stone-200" />
      <div className="grid gap-10 lg:grid-cols-12">
        <div className="aspect-[4/3] animate-pulse bg-stone-200 lg:col-span-7" />
        <div className="h-96 animate-pulse bg-stone-200 lg:col-span-5" />
      </div>
    </div>
  );
}

async function ArtworkContent({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const { artwork, mode, bids, otherLots, ownershipEvents } = await getArtworkDetail(slug);
  const { configured } = getSupabaseConfigStatus();

  if (!artwork) {
    notFound();
  }
  const isReference = isReferenceLot(artwork);
  const isSeeking = isSeekingConsignment(artwork);
  const editorialCode = isSeeking ? artwork.editorialCode : undefined;
  const hasIndividualPiece = !isReference && !isSeeking;
  const design = isSeeking ? consignmentDesigns.find((model) => model.slug === artwork.slug) : undefined;
  const modelPhoto = design && "photo" in design && design.imageUrls.includes(artwork.imageUrls[0]) ? design.photo : undefined;
  const hasOwner = artwork.status === "sold" && Boolean(artwork.ownerId);
  // Newest first. A relisting starts a fresh round for the same piece.
  const relistingIndex = ownershipEvents.findIndex((event) => event.eventType === "relisted");
  const thisRound = relistingIndex < 0 ? ownershipEvents : ownershipEvents.slice(0, relistingIndex);
  const auctionWin = thisRound.find((event) => event.eventType === "auction_won");
  const resold = thisRound.some((event) => event.eventType === "buyout_accepted");

  const imageCredit = [
    ...furnitureCredits.images.map((credit) => ({
      ...credit,
      path: `/furniture/${credit.file}`,
    })),
    ...objectCredits.images.map((credit) => ({
      ...credit,
      path: `/objects/${credit.file}`,
    })),
  ].find((credit) => artwork.imageUrls[0] === credit.path);

  const provenanceSteps = artwork.provenance
    .split(";")
    .map((step) => step.trim())
    .filter(Boolean);

  return (
    <div className="mx-auto max-w-6xl px-6 py-10 sm:px-10 sm:py-14">
      {/* Breadcrumb */}
      <nav
        aria-label="Breadcrumb"
        className="mb-8 flex flex-wrap items-center gap-2 font-mono text-[11px] uppercase tracking-wider text-stone-500"
      >
        <Link href="/" className="hover:text-stone-950">
          Home
        </Link>
        <span>/</span>
        <Link
          href="/#lots"
          className="hover:text-stone-950"
        >
          Individual lots
        </Link>
        <span>/</span>
        <span className="text-stone-900">
          {editorialCode ? "Request" : isReference ? "Reference" : "Lot"} {editorialCode ?? String(artwork.lotNumber).padStart(2, "0")} · {artwork.title}
        </span>
      </nav>

      {/* Title block */}
      <header className="mb-8 max-w-3xl space-y-2">
        <p className="font-mono text-[11px] uppercase tracking-[0.2em] text-stone-500">
          {getLotCategoryLabel(artwork.category)}
          {artwork.originCountry ? ` · ${artwork.originCountry}` : ""}
          {isReference && " · Reference entry"}
          {isSeeking && " · Seeking consignment"}
        </p>
        <h1 className="font-serif text-4xl font-medium leading-tight tracking-tight text-stone-950 sm:text-5xl">
          {artwork.title}
        </h1>
        <p className="font-serif text-2xl text-stone-800 sm:text-3xl">
          {artwork.artistName || "Creator or maker not recorded"}
          {artwork.artistDates && (
            <span className="ml-2 text-lg text-stone-500">
              ({artwork.artistDates})
            </span>
          )}
          {artwork.yearCreated && (
            <span className="ml-2 text-stone-500">· {artwork.yearCreated}</span>
          )}
        </p>
      </header>

      {/* Main 2-column lot layout */}
      <div className="grid items-start gap-10 lg:grid-cols-12">
        {/* Left column: Visual stage + curatorial dossier */}
        <div className="space-y-10 lg:col-span-7">
          {(!isSeeking || artwork.imageUrls.length > 0) && (
            <figure>
              <ArtworkStage
                key={artwork.id}
                title={isSeeking ? `Model example of ${artwork.title}` : artwork.title}
                artistName={artwork.artistName}
                palette={artwork.visualPalette}
                imageUrls={artwork.imageUrls}
                lotNumber={hasIndividualPiece ? artwork.lotNumber : undefined}
              />
              {isSeeking && (
                <figcaption className="mt-2 text-xs text-stone-600">
                  Model example
                  {modelPhoto && (
                    <> · Photograph by <a href={modelPhoto.sourceUrl} className="underline underline-offset-2">{modelPhoto.author}</a>
                      {" · "}<a href={modelPhoto.licenseUrl} className="underline underline-offset-2">{modelPhoto.license}</a></>
                  )}
                </figcaption>
              )}
            </figure>
          )}
          {imageCredit && !isReference && !modelPhoto && (
            <p className="text-xs text-stone-600">
              Reference photograph · {imageCredit.museum} ·{" "}
              <a href={imageCredit.object_url} className="underline underline-offset-2">
                Collection record {imageCredit.accession_number}
              </a>{" "}·{" "}
              <a href={imageCredit.license_url} className="underline underline-offset-2">
                {imageCredit.license}
              </a>
            </p>
          )}

          {/* Curator note */}
          {artwork.curatorNote.trim() && (
            <section className="border-l-2 border-stone-900 bg-white px-6 py-5 shadow-xs">
              <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-stone-400">
                Catalogue note{artwork.curatorName ? ` · ${artwork.curatorName}` : ""}
              </p>
              <p className="mt-2.5 font-serif text-xl leading-relaxed text-stone-900">
                {artwork.curatorNote}
              </p>
            </section>
          )}

          {/* Technical cartel & condition */}
          <section className="space-y-4 border border-stone-200 bg-white p-6">
            <h2 className="font-mono text-[11px] uppercase tracking-[0.18em] text-stone-500">
              {isReference ? "Reference details" : isSeeking ? "Model details" : "Lot details & condition"}
            </h2>
            <dl className="grid gap-x-8 gap-y-4 border-t border-stone-100 pt-4 text-sm sm:grid-cols-2">
              <div>
                <dt className="font-mono text-[10px] uppercase tracking-wider text-stone-400">
                  Materials &amp; construction
                </dt>
                <dd className="mt-1 text-stone-900">{artwork.medium || "Not recorded"}</dd>
              </div>
              <div>
                <dt className="font-mono text-[10px] uppercase tracking-wider text-stone-400">
                  Dimensions
                </dt>
                <dd className="mt-1 text-stone-900">{artwork.dimensions || "Not recorded"}</dd>
              </div>
              <div>
                <dt className="font-mono text-[10px] uppercase tracking-wider text-stone-400">
                  Period / date
                </dt>
                <dd className="mt-1 text-stone-900">{artwork.yearCreated || "Not recorded"}</dd>
              </div>
              <div>
                <dt className="font-mono text-[10px] uppercase tracking-wider text-stone-400">
                  Origin &amp; style
                </dt>
                <dd className="mt-1 text-stone-900">
                  {[artwork.originCountry, artwork.schoolMovement].filter(Boolean).join(" · ") || "Not recorded"}
                </dd>
              </div>
            </dl>
            {design && (
              <p className="border-t border-stone-100 pt-4 text-sm text-stone-600">
                Design source · <a href={design.sourceUrl} className="underline underline-offset-2">{design.sourceName}</a>
              </p>
            )}
            {hasIndividualPiece && (
              <div className="border-t border-stone-100 pt-4">
                <p className="font-mono text-[10px] uppercase tracking-wider text-stone-400">
                  Condition &amp; notes
                </p>
                <p className="mt-1.5 text-sm leading-relaxed text-stone-700">
                  {artwork.conditionReport.trim() || "No condition report has been supplied for this lot."}
                </p>
              </div>
            )}
          </section>

          {/* Provenance timeline */}
          {hasIndividualPiece && (
            <section className="space-y-4 border border-stone-200 bg-white p-6">
              <h2 className="font-mono text-[11px] uppercase tracking-[0.18em] text-stone-500">
                History, provenance &amp; documentation
              </h2>
              {provenanceSteps.length > 0 ? (
                <ol className="space-y-3 border-t border-stone-100 pt-4">
                  {provenanceSteps.map((step, index) => (
                    <li key={`${index}-${step}`} className="flex items-start gap-3 text-sm">
                      <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full border border-stone-300 font-mono text-[10px] text-stone-600">
                        {index + 1}
                      </span>
                      <span className="leading-relaxed text-stone-800">{step}</span>
                    </li>
                  ))}
                </ol>
              ) : (
                <p className="border-t border-stone-100 pt-4 text-sm leading-relaxed text-stone-600">
                  No history or provenance documents have been supplied for this lot.
                </p>
              )}
            </section>
          )}

          {hasIndividualPiece && (ownershipEvents.length > 0 || hasOwner) && (
            <section className="space-y-4 border border-stone-200 bg-white p-6">
              <h2 className="font-mono text-[11px] uppercase tracking-[0.18em] text-stone-500">
                Ownership history on eyebrow
              </h2>
              {ownershipEvents.length > 0 ? (
                <ol className="divide-y divide-stone-100 border-t border-stone-100">
                  {ownershipEvents.map((event) => (
                    <li key={event.id} className="flex flex-wrap justify-between gap-3 py-3 text-sm">
                      <div className="space-y-1">
                        <p className="font-medium text-stone-900">
                          {ownershipEventLabels[event.eventType]}
                          {event.priceEur !== null && ` · ${formatEuro(event.priceEur)}`}
                        </p>
                        {event.fromUsername && (
                          <p>From <Link href={`/u/${event.fromUsername}`} className="underline underline-offset-2">@{event.fromUsername}</Link></p>
                        )}
                        {event.toUsername && (
                          <p>To <Link href={`/u/${event.toUsername}`} className="underline underline-offset-2">@{event.toUsername}</Link></p>
                        )}
                        {event.note && <p className="text-xs text-stone-600">{event.note}</p>}
                      </div>
                      <time dateTime={event.createdAt} className="font-mono text-[11px] text-stone-500">
                        {ownershipDate.format(new Date(event.createdAt))}
                      </time>
                    </li>
                  ))}
                </ol>
              ) : (
                <p className="text-sm text-stone-600">No ownership transfers are recorded yet.</p>
              )}
            </section>
          )}

          {hasIndividualPiece && (
            <section className="flex flex-wrap items-center justify-between gap-4 border border-stone-200 bg-stone-100/60 px-6 py-4 text-sm">
              <div>
                <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-stone-500">
                  {hasOwner ? "Current owner" : "Seller / consignor"}
                </p>
                {hasOwner && artwork.ownerUsername ? (
                  <Link href={`/u/${artwork.ownerUsername}`} className="font-medium text-stone-950 underline underline-offset-4">
                    {artwork.ownerName || `@${artwork.ownerUsername}`}’s collection
                  </Link>
                ) : (
                  <p className="mt-0.5 font-medium text-stone-900">
                    {hasOwner ? (artwork.ownerName || "Private collection") : (artwork.sellerLabel || "Seller to be confirmed")}
                  </p>
                )}
                <p className="text-xs text-stone-600">{hasOwner ? artwork.ownerLocation : artwork.sellerLocation}</p>
              </div>
            </section>
          )}
        </div>

        {/* Right column: Sticky BidPanel */}
        <div className="lg:col-span-5">
          {isSeeking ? (
            <aside className="space-y-4 border border-[#bdcbbf] bg-[#edf1ea] p-6 text-[#233c32] lg:sticky lg:top-8">
              <h2 className="font-serif text-2xl">Seeking consignment</h2>
              <p className="text-sm leading-relaxed">
                We’re looking for an example of this design for auction. If you own one,
                send us photographs and tell us about its condition and provenance.
              </p>
              <Link href="/sell" className="inline-block bg-[#233c32] px-5 py-3 text-sm font-medium text-white hover:bg-[#304c3e]">
                Offer your piece for consignment
              </Link>
            </aside>
          ) : isReference ? (
            <aside className="space-y-4 border border-stone-200 bg-stone-100/60 p-6 lg:sticky lg:top-8">
              <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-stone-500">
                Reference entry
              </p>
              <h2 className="font-serif text-2xl text-stone-950">
                About this piece
              </h2>
              <p className="text-sm leading-relaxed text-stone-700">
                This piece is shown for reference.
              </p>
              {imageCredit && (
                <p className="border-t border-stone-200 pt-4 text-xs leading-relaxed text-stone-600">
                  Reference photograph · {imageCredit.museum} ·{" "}
                  <a href={imageCredit.object_url} className="underline underline-offset-2">
                    Collection record {imageCredit.accession_number}
                  </a>{" "}·{" "}
                  <a href={imageCredit.license_url} className="underline underline-offset-2">
                    {imageCredit.license}
                  </a>
                </p>
              )}
            </aside>
          ) : (
            <BidPanel
              key={`${mode}:${artwork.id}:${artwork.auctionRound ?? 1}:${artwork.status}:${artwork.ownerId ?? ""}`}
              artwork={artwork}
              initialBids={bids}
              auctionWinnerId={auctionWin?.toUserId ?? (hasOwner || resold ? null : artwork.winnerId)}
              auctionHammerEur={auctionWin?.priceEur ?? (resold ? null : artwork.winningBidEur)}
              resold={resold}
              supabaseConfigured={configured && mode === "supabase"}
            />
          )}
        </div>
      </div>

      {!isSeeking && <SellerInvitation />}

      {/* Other individual lots */}
      {otherLots.length > 0 && (
        <section className="mt-16 border-t border-stone-200 pt-12">
          <div className="mb-8 flex items-baseline justify-between gap-4">
            <h2 className="font-serif text-3xl font-medium text-stone-950">
              More pieces to discover
            </h2>
            <Link
              href="/#lots"
              className="font-mono text-[11px] uppercase tracking-wider text-stone-600 underline underline-offset-4 hover:text-stone-950"
            >
              Full catalogue →
            </Link>
          </div>
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {otherLots.map((lot) => (
              <ArtworkCard key={lot.id} lot={lot} />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}

export default function ArtworkPage({
  params,
}: PageProps<"/artworks/[slug]">) {
  return (
    <Suspense fallback={<ArtworkSkeleton />}>
      <ArtworkContent params={params} />
    </Suspense>
  );
}
