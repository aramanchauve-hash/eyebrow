import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { SaleLotsBrowser } from "@/components/sale-lots-browser";
import { formatClosingSchedule, getSaleWithLots } from "@/lib/data/catalog";

function SaleSkeleton() {
  return (
    <div className="mx-auto max-w-6xl space-y-10 px-6 py-12 sm:px-10">
      <div className="h-4 w-56 animate-pulse bg-stone-200" />
      <div className="h-12 w-2/3 animate-pulse bg-stone-200" />
      <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
        <div className="aspect-[4/3] animate-pulse bg-stone-200" />
        <div className="aspect-[4/3] animate-pulse bg-stone-200" />
        <div className="aspect-[4/3] animate-pulse bg-stone-200" />
      </div>
    </div>
  );
}

async function SaleContent({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const { sale, lots } = await getSaleWithLots(slug);

  if (!sale) {
    notFound();
  }

  const isLive = sale.status === "live";

  return (
    <div className="mx-auto max-w-6xl px-6 py-10 sm:px-10 sm:py-14">
      {/* Breadcrumb */}
      <nav
        aria-label="Fil d'Ariane"
        className="mb-8 flex flex-wrap items-center gap-2 font-mono text-[11px] uppercase tracking-wider text-stone-500"
      >
        <Link href="/" className="hover:text-stone-950">
          Accueil
        </Link>
        <span>/</span>
        <Link href="/#ventes" className="hover:text-stone-950">
          Ventes thématiques
        </Link>
        <span>/</span>
        <span className="text-stone-900">
          Vente N° {String(sale.saleNumber).padStart(2, "0")}
        </span>
      </nav>

      {/* Sale Editorial Header */}
      <header className="grid gap-8 pb-12 lg:grid-cols-12">
        <div className="space-y-5 lg:col-span-8">
          <div className="flex flex-wrap items-center gap-3 font-mono text-[11px] uppercase tracking-[0.2em]">
            <span
              className={
                isLive
                  ? "inline-flex items-center gap-1.5 rounded-full border border-emerald-700/30 bg-emerald-50 px-2.5 py-0.5 text-emerald-900"
                  : "inline-flex items-center gap-1.5 rounded-full border border-stone-300 bg-stone-100 px-2.5 py-0.5 text-stone-700"
              }
            >
              <span
                className={
                  isLive
                    ? "h-1.5 w-1.5 rounded-full bg-emerald-600"
                    : "h-1.5 w-1.5 rounded-full bg-stone-500"
                }
              />
              {isLive ? "Enchères ouvertes" : "Vente à venir"}
            </span>
            <span className="text-stone-500">{sale.themeTag}</span>
          </div>

          <h1 className="font-serif text-4xl font-medium leading-[1.1] tracking-tight text-stone-950 sm:text-5xl">
            {sale.title}
          </h1>

          <p className="font-serif text-xl italic leading-relaxed text-stone-700">
            {sale.subtitle}
          </p>

          <p className="max-w-2xl text-sm leading-relaxed text-stone-600 sm:text-base">
            {sale.editorialNote}
          </p>
        </div>

        <aside className="flex flex-col justify-between border border-stone-200 bg-white p-6 lg:col-span-4">
          <div className="space-y-4">
            <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-stone-400">
              Note curatoriale
            </p>
            <div>
              <p className="font-serif text-xl font-medium text-stone-950">
                {sale.curatorName}
              </p>
              <p className="text-xs text-stone-500">
                {sale.curatorRole} · {sale.curatorLocation}
              </p>
            </div>
          </div>

          <dl className="mt-6 space-y-3 border-t border-stone-100 pt-4 text-xs">
            <div className="flex items-center justify-between gap-4">
              <dt className="text-stone-500">Nombre de lots</dt>
              <dd className="font-mono font-medium text-stone-900">
                {lots.length} lot{lots.length > 1 ? "s" : ""}
              </dd>
            </div>
            <div className="flex items-center justify-between gap-4">
              <dt className="text-stone-500">Clôture</dt>
              <dd className="font-mono text-stone-900">
                {formatClosingSchedule(sale.endsAt)}
              </dd>
            </div>
            <div className="flex items-center justify-between gap-4">
              <dt className="text-stone-500">Anti-sniping</dt>
              <dd className="font-mono text-stone-700">
                +2 min si enchère finale
              </dd>
            </div>
          </dl>
        </aside>
      </header>

      {/* Catalog Grid with Client Filters */}
      <SaleLotsBrowser lots={lots} />
    </div>
  );
}

export default function SalePage({ params }: PageProps<"/sales/[slug]">) {
  return (
    <Suspense fallback={<SaleSkeleton />}>
      <SaleContent params={params} />
    </Suspense>
  );
}
