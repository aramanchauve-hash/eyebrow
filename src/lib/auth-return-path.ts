/** Resolve the post-login destination as a path on the current site. */
export function getAuthReturnPath(next: string | null | undefined): string {
  const localOrigin = "https://local.invalid";
  if (next?.startsWith("/") && !next.startsWith("//") && URL.canParse(next, localOrigin)) {
    const url = new URL(next, localOrigin);
    if (url.origin === localOrigin && !url.pathname.startsWith("//")) {
      return url.pathname + url.search + url.hash;
    }
  }
  return "/account";
}
