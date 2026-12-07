"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import type { VisualPalette } from "@/types/catalog";

interface AuctionOption {
  id: string;
  title: string;
  saleNumber: number;
  endsAt: string;
}

interface SubmitArtworkFormProps {
  userId: string;
  sellerDisplayName: string;
  sellerLocation: string;
  auctions: AuctionOption[];
}

interface PhotoSlot {
  label: string;
  hint: string;
  file: File | null;
  previewUrl: string | null;
}

const ACCEPTED_MIME_TYPES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/avif",
]);
const MAX_FILE_BYTES = 8 * 1024 * 1024;

const PALETTE_OPTIONS: { value: VisualPalette; label: string }[] = [
  { value: "carpathian-ochre", label: "Ocres des Carpates (plein air)" },
  { value: "barbizon-moss", label: "Gris & mousse de Barbizon" },
  { value: "bucharest-anemone", label: "Carmin & carton gris (pastel)" },
  { value: "salon-umber", label: "Encre & vergé (atelier / gravure)" },
  { value: "krakow-gold", label: "Or & émeraude (Sécession)" },
  { value: "prague-twilight", label: "Bleu crépusculaire (symbolisme)" },
];

function createArtworkSlug(artistName: string, title: string): string {
  const base = `${artistName}-${title}`
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 48);
  const suffix = Math.random().toString(36).slice(2, 7);
  return `${base || "lot"}-${suffix}`;
}

function getFileExtension(file: File): string {
  const fromName = file.name.split(".").pop()?.toLowerCase();
  if (fromName && ["jpg", "jpeg", "png", "webp", "avif"].includes(fromName)) {
    return fromName;
  }
  if (file.type === "image/png") return "png";
  if (file.type === "image/webp") return "webp";
  if (file.type === "image/avif") return "avif";
  return "jpg";
}

export function SubmitArtworkForm({
  userId,
  sellerDisplayName,
  sellerLocation,
  auctions,
}: SubmitArtworkFormProps) {
  const router = useRouter();
  const previewUrlsRef = useRef<string[]>([]);

  const [slots, setSlots] = useState<PhotoSlot[]>([
    {
      label: "1. Vue d'ensemble (face)",
      hint: "Œuvre entière avec ou sans cadre",
      file: null,
      previewUrl: null,
    },
    {
      label: "2. Détail / signature (optionnel)",
      hint: "Touche, signature, date ou timbre d'atelier",
      file: null,
      previewUrl: null,
    },
    {
      label: "3. Verso & étiquettes (optionnel)",
      hint: "Dos du panneau, châssis, cachets ou anciennes étiquettes",
      file: null,
      previewUrl: null,
    },
  ]);

  const [artistName, setArtistName] = useState("");
  const [artistDates, setArtistDates] = useState("");
  const [title, setTitle] = useState("");
  const [yearCreated, setYearCreated] = useState("");
  const [originCountry, setOriginCountry] = useState("");
  const [schoolMovement, setSchoolMovement] = useState("");
  const [medium, setMedium] = useState("");
  const [dimensions, setDimensions] = useState("");
  const [provenance, setProvenance] = useState("");
  const [conditionReport, setConditionReport] = useState("");
  const [curatorNote, setCuratorNote] = useState("");
  const [visualPalette, setVisualPalette] =
    useState<VisualPalette>("carpathian-ochre");

  const [auctionId, setAuctionId] = useState<string>(auctions[0]?.id ?? "");
  const [estimateLowEur, setEstimateLowEur] = useState("1500");
  const [estimateHighEur, setEstimateHighEur] = useState("2200");
  const [startingPriceEur, setStartingPriceEur] = useState("1200");
  const [reservePriceEur, setReservePriceEur] = useState("");

  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    const urlsToRevoke = previewUrlsRef.current;
    return () => {
      urlsToRevoke.forEach((url) => URL.revokeObjectURL(url));
    };
  }, []);

  function handleFileChange(index: number, fileList: FileList | null) {
    setErrorMsg(null);
    const file = fileList?.[0] ?? null;

    if (file) {
      if (!ACCEPTED_MIME_TYPES.has(file.type)) {
        setErrorMsg(
          "Format non pris en charge. Utilisez JPEG, PNG, WebP ou AVIF."
        );
        return;
      }
      if (file.size > MAX_FILE_BYTES) {
        setErrorMsg("Chaque photo doit peser au maximum 8 Mo.");
        return;
      }
    }

    setSlots((prev) =>
      prev.map((slot, idx) => {
        if (idx !== index) return slot;
        if (slot.previewUrl) {
          URL.revokeObjectURL(slot.previewUrl);
        }
        if (!file) {
          return { ...slot, file: null, previewUrl: null };
        }
        const nextUrl = URL.createObjectURL(file);
        previewUrlsRef.current.push(nextUrl);
        return { ...slot, file, previewUrl: nextUrl };
      })
    );
  }

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    setErrorMsg(null);

    const low = Number.parseInt(estimateLowEur, 10);
    const high = Number.parseInt(estimateHighEur, 10);
    const start = Number.parseInt(startingPriceEur, 10);
    const reserve = reservePriceEur.trim()
      ? Number.parseInt(reservePriceEur, 10)
      : null;

    if (!Number.isFinite(low) || low <= 0) {
      setErrorMsg("L'estimation basse doit être un montant positif en euros.");
      return;
    }
    if (!Number.isFinite(high) || high < low) {
      setErrorMsg(
        "L'estimation haute doit être supérieure ou égale à l'estimation basse."
      );
      return;
    }
    if (!Number.isFinite(start) || start <= 0) {
      setErrorMsg("La mise à prix doit être un montant positif en euros.");
      return;
    }
    if (reserve !== null && (!Number.isFinite(reserve) || reserve < start)) {
      setErrorMsg(
        "Le prix de réserve (optionnel) doit être au moins égal à la mise à prix."
      );
      return;
    }

    setSubmitting(true);
    const supabase = createClient();
    const slug = createArtworkSlug(artistName, title);
    const uploadedUrls: string[] = [];

    for (let idx = 0; idx < slots.length; idx++) {
      const file = slots[idx]?.file;
      if (!file) continue;

      const ext = getFileExtension(file);
      const storagePath = `${userId}/${slug}-${idx}.${ext}`;

      const { error: uploadError } = await supabase.storage
        .from("artwork-images")
        .upload(storagePath, file, {
          upsert: true,
          contentType: file.type,
        });

      if (uploadError) {
        setErrorMsg(
          `Erreur lors de l'envoi de la photo ${idx + 1} : ${uploadError.message}`
        );
        setSubmitting(false);
        return;
      }

      const { data: urlData } = supabase.storage
        .from("artwork-images")
        .getPublicUrl(storagePath);

      if (urlData?.publicUrl) {
        uploadedUrls.push(urlData.publicUrl);
      }
    }

    const { error: insertError } = await supabase.from("artworks").insert({
      slug,
      auction_id: auctionId || null,
      seller_id: userId,
      seller_label: `Collection particulière · ${sellerDisplayName}`,
      seller_location: sellerLocation || "Europe",
      artist_name: artistName.trim(),
      artist_dates: artistDates.trim() || null,
      title: title.trim(),
      year_created: yearCreated.trim(),
      origin_country: originCountry.trim(),
      school_movement: schoolMovement.trim() || null,
      medium: medium.trim(),
      dimensions: dimensions.trim(),
      provenance: provenance.trim(),
      condition_report: conditionReport.trim(),
      curator_note: curatorNote.trim(),
      visual_palette: visualPalette,
      image_urls: uploadedUrls,
      estimate_low_eur: low,
      estimate_high_eur: high,
      starting_price_eur: start,
      reserve_price_eur: reserve,
      status: "pending_curation",
    });

    if (insertError) {
      setErrorMsg(insertError.message);
      setSubmitting(false);
      return;
    }

    router.refresh();
    router.push("/account?submitted=1");
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-10">
      {/* 1. Photographies */}
      <section className="space-y-4 border border-stone-200 bg-white p-6">
        <div className="border-b border-stone-100 pb-3">
          <h2 className="font-serif text-2xl font-medium text-stone-950">
            Photographies de l&apos;œuvre
          </h2>
          <p className="mt-1 text-xs text-stone-500">
            Formats acceptés : JPEG, PNG, WebP, AVIF (8 Mo max par photo).
            Elles sont stockées dans votre espace Supabase Storage et alimentent
            les 3 vues de la fiche lot.
          </p>
        </div>

        <div className="grid gap-4 sm:grid-cols-3">
          {slots.map((slot, index) => (
            <div
              key={slot.label}
              className="flex flex-col justify-between border border-stone-200 bg-stone-50/60 p-4"
            >
              <div className="space-y-2">
                <p className="font-mono text-[11px] font-medium text-stone-800">
                  {slot.label}
                </p>
                <p className="text-[11px] leading-relaxed text-stone-500">
                  {slot.hint}
                </p>
              </div>

              {slot.previewUrl ? (
                <div className="mt-3 space-y-2">
                  <div className="aspect-[4/3] overflow-hidden border border-stone-300 bg-white">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={slot.previewUrl}
                      alt={slot.label}
                      className="h-full w-full object-cover"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={() => handleFileChange(index, null)}
                    className="font-mono text-[10px] uppercase tracking-wider text-stone-600 underline underline-offset-4 hover:text-stone-950"
                  >
                    Retirer la photo
                  </button>
                </div>
              ) : (
                <label className="mt-4 flex aspect-[4/3] cursor-pointer flex-col items-center justify-center border border-dashed border-stone-300 bg-white px-3 text-center text-xs text-stone-500 transition-colors hover:border-stone-500 hover:text-stone-800">
                  <span>Choisir une image</span>
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp,image/avif"
                    onChange={(e) => handleFileChange(index, e.target.files)}
                    className="sr-only"
                  />
                </label>
              )}
            </div>
          ))}
        </div>

        <div className="pt-2">
          <label
            htmlFor="sell-palette"
            className="block font-mono text-[10px] uppercase tracking-[0.18em] text-stone-500"
          >
            Teinte de passe-partout / planche de repli (si sans photo)
          </label>
          <select
            id="sell-palette"
            value={visualPalette}
            onChange={(e) => setVisualPalette(e.target.value as VisualPalette)}
            className="mt-1.5 w-full border border-stone-300 bg-white px-3 py-2 text-sm text-stone-900 focus:border-stone-700 focus:outline-none sm:max-w-md"
          >
            {PALETTE_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        </div>
      </section>

      {/* 2. Identification & cartel */}
      <section className="space-y-5 border border-stone-200 bg-white p-6">
        <div className="border-b border-stone-100 pb-3">
          <h2 className="font-serif text-2xl font-medium text-stone-950">
            Identification &amp; cartel technique
          </h2>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <label
              htmlFor="sell-artist"
              className="block font-mono text-[10px] uppercase tracking-[0.18em] text-stone-500"
            >
              Artiste / Attribution *
            </label>
            <input
              id="sell-artist"
              type="text"
              required
              placeholder="ex. Gheorghe Petrașcu"
              value={artistName}
              onChange={(e) => setArtistName(e.target.value)}
              className="w-full border border-stone-300 bg-white px-3 py-2 text-sm text-stone-950 focus:border-stone-700 focus:outline-none"
            />
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="sell-dates"
              className="block font-mono text-[10px] uppercase tracking-[0.18em] text-stone-500"
            >
              Dates de l&apos;artiste
            </label>
            <input
              id="sell-dates"
              type="text"
              placeholder="ex. 1872–1949"
              value={artistDates}
              onChange={(e) => setArtistDates(e.target.value)}
              className="w-full border border-stone-300 bg-white px-3 py-2 text-sm text-stone-950 focus:border-stone-700 focus:outline-none"
            />
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-3">
          <div className="space-y-1.5 sm:col-span-2">
            <label
              htmlFor="sell-title"
              className="block font-mono text-[10px] uppercase tracking-[0.18em] text-stone-500"
            >
              Titre de l&apos;œuvre *
            </label>
            <input
              id="sell-title"
              type="text"
              required
              placeholder="ex. Maison bleue à Târgoviște"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="w-full border border-stone-300 bg-white px-3 py-2 text-sm text-stone-950 focus:border-stone-700 focus:outline-none"
            />
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="sell-year"
              className="block font-mono text-[10px] uppercase tracking-[0.18em] text-stone-500"
            >
              Datation *
            </label>
            <input
              id="sell-year"
              type="text"
              required
              placeholder="ex. vers 1926"
              value={yearCreated}
              onChange={(e) => setYearCreated(e.target.value)}
              className="w-full border border-stone-300 bg-white px-3 py-2 text-sm text-stone-950 focus:border-stone-700 focus:outline-none"
            />
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <label
              htmlFor="sell-origin"
              className="block font-mono text-[10px] uppercase tracking-[0.18em] text-stone-500"
            >
              Pays / Aire géographique *
            </label>
            <input
              id="sell-origin"
              type="text"
              required
              placeholder="ex. Roumanie, Pologne, Turquie…"
              value={originCountry}
              onChange={(e) => setOriginCountry(e.target.value)}
              className="w-full border border-stone-300 bg-white px-3 py-2 text-sm text-stone-950 focus:border-stone-700 focus:outline-none"
            />
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="sell-school"
              className="block font-mono text-[10px] uppercase tracking-[0.18em] text-stone-500"
            >
              École / Mouvement
            </label>
            <input
              id="sell-school"
              type="text"
              placeholder="ex. École de Bucarest, Jeune Pologne…"
              value={schoolMovement}
              onChange={(e) => setSchoolMovement(e.target.value)}
              className="w-full border border-stone-300 bg-white px-3 py-2 text-sm text-stone-950 focus:border-stone-700 focus:outline-none"
            />
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <label
              htmlFor="sell-medium"
              className="block font-mono text-[10px] uppercase tracking-[0.18em] text-stone-500"
            >
              Technique &amp; support *
            </label>
            <input
              id="sell-medium"
              type="text"
              required
              placeholder="ex. Huile sur carton entoilé"
              value={medium}
              onChange={(e) => setMedium(e.target.value)}
              className="w-full border border-stone-300 bg-white px-3 py-2 text-sm text-stone-950 focus:border-stone-700 focus:outline-none"
            />
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="sell-dimensions"
              className="block font-mono text-[10px] uppercase tracking-[0.18em] text-stone-500"
            >
              Dimensions (hors / avec cadre) *
            </label>
            <input
              id="sell-dimensions"
              type="text"
              required
              placeholder="ex. 27 × 35 cm (41 × 49 cm encadré)"
              value={dimensions}
              onChange={(e) => setDimensions(e.target.value)}
              className="w-full border border-stone-300 bg-white px-3 py-2 text-sm text-stone-950 focus:border-stone-700 focus:outline-none"
            />
          </div>
        </div>
      </section>

      {/* 3. Provenance & Conservation */}
      <section className="space-y-5 border border-stone-200 bg-white p-6">
        <div className="border-b border-stone-100 pb-3">
          <h2 className="font-serif text-2xl font-medium text-stone-950">
            Provenance, état &amp; regard curatorial
          </h2>
          <p className="mt-1 text-xs text-stone-500">
            Séparez les étapes de provenance par un point-virgule (<code>;</code>)
            pour générer automatiquement la frise chronologique sur la fiche lot.
          </p>
        </div>

        <div className="space-y-1.5">
          <label
            htmlFor="sell-provenance"
            className="block font-mono text-[10px] uppercase tracking-[0.18em] text-stone-500"
          >
            Historique de provenance *
          </label>
          <textarea
            id="sell-provenance"
            rows={3}
            required
            placeholder="Atelier de l'artiste ; collection Dr. N. Ionescu, Bucarest (vers 1938) ; collection privée actuelle."
            value={provenance}
            onChange={(e) => setProvenance(e.target.value)}
            className="w-full border border-stone-300 bg-white px-3 py-2 text-sm text-stone-950 focus:border-stone-700 focus:outline-none"
          />
        </div>

        <div className="space-y-1.5">
          <label
            htmlFor="sell-condition"
            className="block font-mono text-[10px] uppercase tracking-[0.18em] text-stone-500"
          >
            Rapport d&apos;état &amp; restaurations connues *
          </label>
          <textarea
            id="sell-condition"
            rows={2}
            required
            placeholder="Couche picturale saine, vernis homogène, infime usure en feuillure."
            value={conditionReport}
            onChange={(e) => setConditionReport(e.target.value)}
            className="w-full border border-stone-300 bg-white px-3 py-2 text-sm text-stone-950 focus:border-stone-700 focus:outline-none"
          />
        </div>

        <div className="space-y-1.5">
          <label
            htmlFor="sell-note"
            className="block font-mono text-[10px] uppercase tracking-[0.18em] text-stone-500"
          >
            Présentation de l&apos;œuvre (pour la lecture curatoriale) *
          </label>
          <textarea
            id="sell-note"
            rows={3}
            required
            placeholder="Pourquoi cette pièce mérite d'entrer dans la vente : contexte, touche, rareté sur le marché…"
            value={curatorNote}
            onChange={(e) => setCuratorNote(e.target.value)}
            className="w-full border border-stone-300 bg-white px-3 py-2 text-sm text-stone-950 focus:border-stone-700 focus:outline-none"
          />
        </div>
      </section>

      {/* 4. Vente souhaitée & estimations */}
      <section className="space-y-5 border border-stone-200 bg-white p-6">
        <div className="border-b border-stone-100 pb-3">
          <h2 className="font-serif text-2xl font-medium text-stone-950">
            Orientation &amp; estimation proposée
          </h2>
        </div>

        <div className="space-y-1.5">
          <label
            htmlFor="sell-auction"
            className="block font-mono text-[10px] uppercase tracking-[0.18em] text-stone-500"
          >
            Vente thématique souhaitée
          </label>
          <select
            id="sell-auction"
            value={auctionId}
            onChange={(e) => setAuctionId(e.target.value)}
            className="w-full border border-stone-300 bg-white px-3 py-2 text-sm text-stone-950 focus:border-stone-700 focus:outline-none"
          >
            {auctions.map((a) => (
              <option key={a.id} value={a.id}>
                Vente N° {String(a.saleNumber).padStart(2, "0")} — {a.title}
              </option>
            ))}
            <option value="">À orienter par le comité curatorial</option>
          </select>
        </div>

        <div className="grid gap-4 sm:grid-cols-4">
          <div className="space-y-1.5">
            <label
              htmlFor="sell-est-low"
              className="block font-mono text-[10px] uppercase tracking-[0.18em] text-stone-500"
            >
              Estimation basse (€) *
            </label>
            <input
              id="sell-est-low"
              type="number"
              min={50}
              required
              value={estimateLowEur}
              onChange={(e) => setEstimateLowEur(e.target.value)}
              className="w-full border border-stone-300 bg-white px-3 py-2 font-mono text-sm text-stone-950 focus:border-stone-700 focus:outline-none"
            />
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="sell-est-high"
              className="block font-mono text-[10px] uppercase tracking-[0.18em] text-stone-500"
            >
              Estimation haute (€) *
            </label>
            <input
              id="sell-est-high"
              type="number"
              min={50}
              required
              value={estimateHighEur}
              onChange={(e) => setEstimateHighEur(e.target.value)}
              className="w-full border border-stone-300 bg-white px-3 py-2 font-mono text-sm text-stone-950 focus:border-stone-700 focus:outline-none"
            />
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="sell-start"
              className="block font-mono text-[10px] uppercase tracking-[0.18em] text-stone-500"
            >
              Mise à prix (€) *
            </label>
            <input
              id="sell-start"
              type="number"
              min={50}
              required
              value={startingPriceEur}
              onChange={(e) => setStartingPriceEur(e.target.value)}
              className="w-full border border-stone-300 bg-white px-3 py-2 font-mono text-sm text-stone-950 focus:border-stone-700 focus:outline-none"
            />
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="sell-reserve"
              className="block font-mono text-[10px] uppercase tracking-[0.18em] text-stone-500"
            >
              Prix de réserve (€)
            </label>
            <input
              id="sell-reserve"
              type="number"
              min={50}
              placeholder="Optionnel"
              value={reservePriceEur}
              onChange={(e) => setReservePriceEur(e.target.value)}
              className="w-full border border-stone-300 bg-white px-3 py-2 font-mono text-sm text-stone-950 focus:border-stone-700 focus:outline-none"
            />
          </div>
        </div>
      </section>

      {errorMsg && (
        <div className="border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-900">
          {errorMsg}
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-4 border-t border-stone-200 pt-6">
        <p className="text-xs text-stone-500">
          Votre œuvre entrera d&apos;abord en file de curation (statut{" "}
          <code>pending_curation</code>) avant publication au catalogue.
        </p>
        <button
          type="submit"
          disabled={submitting}
          className="bg-stone-950 px-7 py-3 text-sm font-medium text-stone-50 transition-colors hover:bg-stone-800 disabled:opacity-50"
        >
          {submitting
            ? "Envoi des photos et du dossier..."
            : "Soumettre à la curation →"}
        </button>
      </div>
    </form>
  );
}
