"use client";

import Link from "next/link";
import { useState } from "react";

export function SellerInvitation() {
  const [copied, setCopied] = useState(false);
  const [manualLink, setManualLink] = useState("");

  async function copyInvitation() {
    const url = new URL("/sell", window.location.origin).href;
    try {
      await navigator.clipboard.writeText(url);
      setManualLink("");
      setCopied(true);
    } catch {
      setCopied(false);
      setManualLink(url);
    }
  }

  return (
    <section aria-label="Invitation to sellers" className="mt-10 border-l-2 border-stone-700 bg-stone-100 px-6 py-7 sm:px-8">
      <h2 className="font-serif text-2xl font-medium text-stone-950 sm:text-3xl">
        Have a piece to sell?
      </h2>
      <p className="mt-2 max-w-xl text-sm leading-relaxed text-stone-700">
        We’re looking for artworks, clothing, designer furniture, objects of
        interest, curiosities and memorabilia. Tell us the story of your piece
        and submit it for auction as an individual lot.
      </p>
      <div className="mt-5 flex flex-wrap items-center gap-x-6 gap-y-3">
        <Link href="/sell" className="bg-stone-950 px-5 py-3 text-sm font-medium text-stone-50 hover:bg-stone-800">
          Submit a piece
        </Link>
        <button type="button" onClick={copyInvitation} className="text-sm text-stone-700 underline underline-offset-4 hover:text-stone-950">
          Copy invitation link for a seller
        </button>
      </div>
      <p role="status" className="text-sm text-stone-700">
        {copied && <span className="mt-3 block">Link copied. You can now send it to the seller.</span>}
      </p>
      {manualLink && (
        <label className="mt-4 block text-sm text-stone-700">
          Invitation link to copy
          <input
            type="url"
            readOnly
            value={manualLink}
            onFocus={(event) => event.target.select()}
            className="mt-1 block w-full max-w-md border border-stone-300 bg-white px-3 py-2"
          />
        </label>
      )}
    </section>
  );
}
