import Image from "next/image";
import Link from "next/link";
import { Suspense } from "react";
import { LotsBrowser } from "@/components/lots-browser";
import { SellerInvitation } from "@/components/seller-invitation";
import { getHomeData } from "@/lib/data/catalog";
import credits from "../../public/objects/credits.json";

function HomeHero() {
  const room = credits.images.find((image) => image.file === "interior.jpg");

  return (
    <section className="grid bg-[#19392f] text-[#fcf8ec] md:grid-cols-[0.85fr_1.15fr]">
      <div className="flex flex-col justify-center px-6 py-10 sm:px-10 sm:py-14 lg:py-16 xl:pl-[max(3.5rem,calc((100vw-76rem)/2+1.5rem))]">
        <p className="text-xs font-medium uppercase tracking-[0.18em] text-[#dbdfba]">
          Lifestyle auctions
        </p>
        <h1 className="my-5 font-serif text-[clamp(4.5rem,8vw,8.5rem)] font-medium leading-[0.85] tracking-[-0.055em]">
          The joy of<br /> <em className="font-normal">the find.</em>
        </h1>
        <p className="mt-2 max-w-md text-base leading-relaxed text-[#f0ede1] sm:text-lg">
          An armchair for the sitting room, a curiosity for the shelf, a trading
          card to complete a set. Bidding on each new lot runs for one week.
          We ship it to the winning bidder via UPS.
        </p>
        <div className="mt-7 flex flex-wrap items-center gap-x-6 gap-y-4">
          <Link href="/#lots" className="inline-flex items-center gap-4 bg-[#f0e2b0] px-5 py-3 text-sm font-medium text-[#1b342a] hover:bg-[#fff1c8]">
            Browse the catalogue <span aria-hidden="true">↓</span>
          </Link>
          <Link href="/sell" className="text-sm text-[#fcf8ec] underline decoration-[#bcc2a8] underline-offset-4 hover:decoration-white">
            Submit a piece
          </Link>
        </div>
      </div>
      <figure className="relative min-h-64 overflow-hidden bg-[#686454] sm:min-h-80 md:min-h-[28rem]">
        <Image src="/objects/interior.jpg" alt="A furnished Viennese drawing room with pale green panelling and gilt details." fill preload sizes="(min-width: 768px) 58vw, 100vw" className="object-cover object-center" />
        {room && (
          <figcaption className="absolute inset-x-0 bottom-0 bg-linear-to-t from-black/80 to-transparent px-6 pt-12 pb-4 text-xs text-white">
            <a href={room.object_url} className="underline decoration-white/60 underline-offset-4 hover:decoration-white">
              Room from the Palais Paar, Vienna · The Metropolitan Museum of Art
            </a>
          </figcaption>
        )}
      </figure>
    </section>
  );
}

async function Catalogue() {
  const { mode, artworks } = await getHomeData();
  return <LotsBrowser lots={artworks} demo={mode !== "supabase"} />;
}

export default function HomePage() {
  return (
    <>
      <HomeHero />
      <div className="mx-auto max-w-7xl px-5 sm:px-10 lg:px-14">
        <section id="lots" className="scroll-mt-6 py-10 sm:py-14">
          <Suspense fallback={<p role="status" className="py-12 text-stone-600">Loading the catalogue…</p>}>
            <Catalogue />
          </Suspense>
          <SellerInvitation />
        </section>
        <section id="personal-shopper" className="grid scroll-mt-6 gap-5 border-t border-[#d6d1c5] py-10 sm:py-14 md:grid-cols-[0.8fr_1.2fr] md:gap-10">
          <h2 className="font-serif text-4xl font-medium tracking-tight text-[#233c32]">
            What we look for
          </h2>
          <p className="max-w-2xl text-base leading-relaxed text-stone-700">
            A maker’s stamp under a chair, a hallmark on a teapot or a date printed
            on a card can help trace an object’s history. Each listing records
            its materials, marks and any provenance the seller can document.
          </p>
        </section>
      </div>
    </>
  );
}
