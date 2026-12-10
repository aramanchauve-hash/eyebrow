import Link from "next/link";

export function SiteFooter() {
  return (
    <footer className="bg-[#19392f] text-[#f5f2e7]">
      <div className="mx-auto flex max-w-7xl flex-col justify-between gap-6 px-5 py-8 sm:flex-row sm:items-center sm:px-10 lg:px-14">
        <div>
          <p className="font-serif text-4xl font-semibold leading-none tracking-[-0.065em]">eyebrow</p>
          <p className="mt-2 text-xs text-[#dbe1cf]">Auctions of artworks, clothing, furniture, objects of interest, curiosities and memorabilia.</p>
        </div>
        <nav aria-label="Footer navigation" className="flex flex-wrap gap-5 text-xs">
          <Link href="/#lots" className="hover:underline">Catalogue</Link>
          <Link href="/collections" className="hover:underline hover:underline-offset-4">Collectors’ market</Link>
          <Link href="/sell" className="hover:underline">Submit a piece</Link>
          <Link href="/setup" className="text-[#dbe1cf] hover:underline">Site setup</Link>
        </nav>
      </div>
    </footer>
  );
}
