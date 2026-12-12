import Link from "next/link";
import { HeaderAuthNav } from "@/components/header-auth-nav";
import { getSupabaseConfigStatus } from "@/lib/supabase/config";

export function SiteHeader() {
  const { configured } = getSupabaseConfigStatus();

  return (
    <header className="border-b border-[#d6d1c5] bg-[#f7f4eb]">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-x-6 gap-y-2 px-5 py-3 sm:px-10 lg:px-14">
        <Link href="/" className="font-serif text-[2.75rem] font-semibold leading-none tracking-[-0.07em] text-[#213c31] hover:text-[#47674e]">
          eyebrow
        </Link>
        <nav aria-label="Main navigation" className="flex flex-wrap items-center gap-x-5 gap-y-2 text-sm text-stone-700 sm:gap-x-7">
          <Link href="/#lots" className="hover:underline hover:underline-offset-4">Catalogue</Link>
          <Link href="/?category=clothing#catalogue-results" className="hover:underline hover:underline-offset-4">Clothing</Link>
          <Link href="/?category=accessories#catalogue-results" className="hover:underline hover:underline-offset-4">Accessories</Link>
          <Link href="/collections" className="hover:underline hover:underline-offset-4">Collectors’ market</Link>
          <Link href="/#personal-shopper" className="hidden hover:underline hover:underline-offset-4 lg:inline">About the house</Link>
          <Link href="/sell" className="border-b border-[#758573] pb-0.5 font-medium text-[#233c32] hover:border-[#233c32]">Submit a piece</Link>
          <HeaderAuthNav supabaseConfigured={configured} />
        </nav>
      </div>
    </header>
  );
}
