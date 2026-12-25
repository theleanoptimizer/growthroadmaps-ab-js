/**
 * Shopify web pixels run in a sandbox iframe whose location is
 * `/web-pixels@…/sandbox/…`. Behavioral tracking must not start there.
 */

const SANDBOX_PATH_RE = /\/web-pixels@/i;

export function isShopifyWebPixelSandboxUrl(url: string | null | undefined): boolean {
  if (!url || typeof url !== "string") return false;
  const trimmed = url.trim();
  if (!trimmed) return false;
  try {
    const origin =
      typeof window !== "undefined" && window.location?.origin
        ? window.location.origin
        : "https://placeholder.local";
    const parsed = new URL(trimmed, origin);
    return SANDBOX_PATH_RE.test(parsed.pathname);
  } catch {
    return SANDBOX_PATH_RE.test(trimmed);
  }
}

export function isCurrentPageShopifyWebPixelSandbox(): boolean {
  if (typeof window === "undefined") return false;
  return isShopifyWebPixelSandboxUrl(window.location.href);
}
