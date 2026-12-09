import { redirect } from "next/navigation";

// Keep existing sale bookmarks useful after moving to individual listings.
export default function SalePage() {
  redirect("/#lots");
}
