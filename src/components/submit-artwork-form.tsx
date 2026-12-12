"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { isLotCategory, LOT_CATEGORIES, type LotCategory } from "@/lib/lot-categories";
import { translateDatabaseMessage } from "@/lib/system-labels";
import { createClient } from "@/lib/supabase/client";
import type { VisualPalette } from "@/types/catalog";

interface SubmitArtworkFormProps {
  userId: string;
  sellerDisplayName: string;
  sellerLocation: string;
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
  { value: "carpathian-ochre", label: "Ochre" },
  { value: "barbizon-moss", label: "Grey and moss green" },
  { value: "bucharest-anemone", label: "Carmine and grey" },
  { value: "salon-umber", label: "Umber" },
  { value: "krakow-gold", label: "Gold and emerald" },
  { value: "prague-twilight", label: "Twilight blue" },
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
}: SubmitArtworkFormProps) {
  const router = useRouter();
  const previewUrlsRef = useRef<string[]>([]);

  const [slots, setSlots] = useState<PhotoSlot[]>([
    {
      label: "Overall view",
      hint: "Photograph the whole piece against a clear background.",
      file: null,
      previewUrl: null,
    },
    {
      label: "Detail",
      hint: "Take a close-up of a signature, maker’s mark or other identifying detail.",
      file: null,
      previewUrl: null,
    },
    {
      label: "Back or underside",
      hint: "Show any label, serial number or stamp.",
      file: null,
      previewUrl: null,
    },
  ]);

  const [category, setCategory] = useState<LotCategory | "">("");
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
          "Choose a JPEG, PNG, WebP or AVIF image."
        );
        return;
      }
      if (file.size > MAX_FILE_BYTES) {
        setErrorMsg("Each photograph must be 8 MB or smaller.");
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

    if (!category) {
      setErrorMsg("Choose a category for your piece.");
      return;
    }

    const low = Number.parseInt(estimateLowEur, 10);
    const high = Number.parseInt(estimateHighEur, 10);
    const start = Number.parseInt(startingPriceEur, 10);
    const reserve = reservePriceEur.trim()
      ? Number.parseInt(reservePriceEur, 10)
      : null;

    if (!Number.isFinite(low) || low <= 0) {
      setErrorMsg("Enter a low estimate greater than zero in euros.");
      return;
    }
    if (!Number.isFinite(high) || high < low) {
      setErrorMsg(
        "The high estimate must be at least as much as the low estimate."
      );
      return;
    }
    if (!Number.isFinite(start) || start <= 0) {
      setErrorMsg("Enter an opening bid greater than zero in euros.");
      return;
    }
    if (reserve !== null && (!Number.isFinite(reserve) || reserve < start)) {
      setErrorMsg(
        "The reserve, if you set one, must be at least as much as the opening bid."
      );
      return;
    }

    setSubmitting(true);
    const supabase = createClient();
    const { error: schemaError } = await supabase
      .from("artworks")
      .select("id, category")
      .limit(0);
    if (schemaError) {
      const missingCategoryColumn = ["42703", "PGRST204"].includes(schemaError.code)
        && /category/.test(`${schemaError.message} ${schemaError.details ?? ""}`);
      setErrorMsg(missingCategoryColumn
        ? "The catalogue category field is missing. Apply all outstanding catalogue migrations through 0014 before accepting new submissions."
        : `Unable to verify the catalogue setup. ${translateDatabaseMessage(schemaError.message)}`);
      setSubmitting(false);
      return;
    }
    // Editorial requests can go live before the database accepts the new category.
    if (category === "accessories") {
      const { data: imports } = await supabase
        .from("catalogue_imports")
        .select("batch")
        .eq("batch", "designer-bags-01");
      if (!imports?.length) {
        setErrorMsg("Accessories submissions are temporarily unavailable. Please try again later.");
        setSubmitting(false);
        return;
      }
    }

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
          `Could not upload photograph ${idx + 1}. ${translateDatabaseMessage(uploadError.message)}`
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
      category,
      auction_id: null,
      seller_id: userId,
      seller_label: `Private collection · ${sellerDisplayName}`,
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
      setErrorMsg(translateDatabaseMessage(insertError.message));
      setSubmitting(false);
      return;
    }

    router.refresh();
    router.push("/account?submitted=1");
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-10">
      {/* Photographs */}
      <section className="space-y-4 border border-stone-200 bg-white p-6">
        <div className="border-b border-stone-100 pb-3">
          <h2 className="font-serif text-2xl font-medium text-stone-950">
            Photographs of your piece
          </h2>
          <p className="mt-1 text-xs text-stone-500">
            Add up to three photographs in JPEG, PNG, WebP or AVIF format,
            up to 8 MB each.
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
                    Remove photograph
                  </button>
                </div>
              ) : (
                <label className="mt-4 flex aspect-[4/3] cursor-pointer flex-col items-center justify-center border border-dashed border-stone-300 bg-white px-3 text-center text-xs text-stone-500 transition-colors hover:border-stone-500 hover:text-stone-800">
                  <span>Choose an image</span>
                  <input
                    type="file"
                    aria-label={`Choose an image for ${slot.label.toLowerCase()}`}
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
            Listing colour if no photograph is available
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

      {/* Catalogue details */}
      <section className="space-y-5 border border-stone-200 bg-white p-6">
        <div className="border-b border-stone-100 pb-3">
          <h2 className="font-serif text-2xl font-medium text-stone-950">
            Describe your piece
          </h2>
        </div>

        <div className="space-y-1.5 sm:max-w-md">
          <label
            htmlFor="sell-category"
            className="block font-mono text-[10px] uppercase tracking-[0.18em] text-stone-500"
          >
            Category *
          </label>
          <select
            id="sell-category"
            required
            value={category}
            onChange={(event) => {
              const value = event.target.value;
              setCategory(isLotCategory(value) ? value : "");
            }}
            className="w-full border border-stone-300 bg-white px-3 py-2 text-sm text-stone-950 focus:border-stone-700 focus:outline-none"
          >
            <option value="" disabled>Choose a category</option>
            {LOT_CATEGORIES.map(({ value, label }) => (
              <option key={value} value={value}>{label}</option>
            ))}
          </select>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <label
              htmlFor="sell-artist"
              className="block font-mono text-[10px] uppercase tracking-[0.18em] text-stone-500"
            >
              Creator, maker or publisher *
            </label>
            <input
              id="sell-artist"
              type="text"
              required
              placeholder="Name, brand or ‘unknown’"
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
              Maker’s dates of birth and death or years active
            </label>
            <input
              id="sell-dates"
              type="text"
              placeholder="e.g. 1872–1949"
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
              Piece or model name *
            </label>
            <input
              id="sell-title"
              type="text"
              required
              placeholder="e.g. Walnut armchair or signed football shirt"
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
              Date made *
            </label>
            <input
              id="sell-year"
              type="text"
              required
              placeholder="e.g. circa 1926"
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
              Country or region of origin *
            </label>
            <input
              id="sell-origin"
              type="text"
              required
              placeholder="e.g. Romania, Poland or Türkiye"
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
              Style, school or movement
            </label>
            <input
              id="sell-school"
              type="text"
              placeholder="e.g. Art Nouveau or the Bucharest School"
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
              Materials and technique *
            </label>
            <input
              id="sell-medium"
              type="text"
              required
              placeholder="e.g. Carved walnut or oil on canvas"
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
              Dimensions in cm *
            </label>
            <input
              id="sell-dimensions"
              type="text"
              required
              placeholder="Height × width, with depth where relevant"
              value={dimensions}
              onChange={(e) => setDimensions(e.target.value)}
              className="w-full border border-stone-300 bg-white px-3 py-2 text-sm text-stone-950 focus:border-stone-700 focus:outline-none"
            />
          </div>
        </div>
      </section>

      {/* Provenance and condition */}
      <section className="space-y-5 border border-stone-200 bg-white p-6">
        <div className="border-b border-stone-100 pb-3">
          <h2 className="font-serif text-2xl font-medium text-stone-950">
            Provenance, condition and history
          </h2>
          <p className="mt-1 text-xs text-stone-500">
            Separate each stage of the piece’s ownership with a semicolon
            (<code>;</code>) so it appears on the catalogue timeline.
          </p>
        </div>

        <div className="space-y-1.5">
          <label
            htmlFor="sell-provenance"
            className="block font-mono text-[10px] uppercase tracking-[0.18em] text-stone-500"
          >
            Ownership history *
          </label>
          <textarea
            id="sell-provenance"
            rows={3}
            required
            placeholder="How did you acquire the piece? Include places, dates and any records you have."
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
            Condition and known repairs or restoration *
          </label>
          <textarea
            id="sell-condition"
            rows={2}
            required
            placeholder="Describe any wear, original parts and repairs you know about."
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
            About the piece *
          </label>
          <textarea
            id="sell-note"
            rows={3}
            required
            placeholder="Tell us the story of your piece and what makes it distinctive."
            value={curatorNote}
            onChange={(e) => setCuratorNote(e.target.value)}
            className="w-full border border-stone-300 bg-white px-3 py-2 text-sm text-stone-950 focus:border-stone-700 focus:outline-none"
          />
        </div>
      </section>

      {/* Estimate and opening bid */}
      <section className="space-y-5 border border-stone-200 bg-white p-6">
        <div className="border-b border-stone-100 pb-3">
          <h2 className="font-serif text-2xl font-medium text-stone-950">
            Estimate and opening bid
          </h2>
          <p className="mt-1 text-xs text-stone-500">
            Enter amounts for this piece only. If a curator accepts it, bidding
            opens immediately and closes seven days later.
          </p>
        </div>

        <div className="grid gap-4 sm:grid-cols-4">
          <div className="space-y-1.5">
            <label
              htmlFor="sell-est-low"
              className="block font-mono text-[10px] uppercase tracking-[0.18em] text-stone-500"
            >
              Low estimate (€) *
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
              High estimate (€) *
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
              Opening bid (€) *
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
              Reserve price (€)
            </label>
            <input
              id="sell-reserve"
              type="number"
              min={50}
              placeholder="Optional"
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
          Our team will review your submission. You can follow its progress
          in your account.
        </p>
        <button
          type="submit"
          disabled={submitting}
          className="bg-stone-950 px-7 py-3 text-sm font-medium text-stone-50 transition-colors hover:bg-stone-800 disabled:opacity-50"
        >
          {submitting
            ? "Sending your submission…"
            : "Submit for review"}
        </button>
      </div>
    </form>
  );
}
