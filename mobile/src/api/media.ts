import { PixelRatio } from "react-native";

export const WEBSITE_ORIGIN = "https://orionropes.vercel.app";
/** Widths the website's image optimizer accepts. Anything else returns 400. */
const RESIZE_WIDTHS = [256, 384, 640, 750, 828, 1080, 1200];

/**
 * Catalogue originals are up to ~1.2 MB each. The website's optimizer returns the same photo at the
 * displayed size (a 384 px card thumbnail is ~10 KB), which keeps image-heavy screens fast on 4G.
 * Returns null for hosts the optimizer cannot serve.
 */
export function resizedImageUrl(url: string, displayWidth: number): string | null {
  if (!url.startsWith(`${WEBSITE_ORIGIN}/`) || url.includes("/_next/image")) return null;
  const pixels = PixelRatio.getPixelSizeForLayoutSize(displayWidth);
  const width = RESIZE_WIDTHS.find((candidate) => candidate >= pixels) ?? RESIZE_WIDTHS[RESIZE_WIDTHS.length - 1];
  const path = decodeURIComponent(url.slice(WEBSITE_ORIGIN.length));
  return `${WEBSITE_ORIGIN}/_next/image?url=${encodeURIComponent(path)}&w=${width}&q=75`;
}

/** Industry photography from the Orion website, keyed by catalogue category slug. */
const INDUSTRY_PHOTOS: Record<string, string> = {
  "general-engineering-ropes": "/solutions/general-engineering-ropes.webp",
  "crane-ropes": "/solutions/crane-ropes.webp",
  "elevator-ropes": "/solutions/elevator-ropes.webp",
  "fishing-and-shipping-ropes": "/solutions/fishing-and-shipping-ropes.webp",
  "haulage-ropes": "/solutions/haulage-ropes.webp",
  "mining-ropes": "/solutions/mining-ropes.webp",
  "oil-and-offshore-drilling-ropes": "/solutions/oil-and-offshore-drilling-ropes.webp",
  "ropes-for-adventure-sports": "/solutions/ropes-for-adventure-sports.webp",
  // The website has no segment photo for structural systems yet; the 1×37 guy-strand application shot stands in.
  "structural-systems-and-safety-systems": "/products/1x37-hero.webp",
};

export function industryPhotoUrl(slug: string, displayWidth: number): string | null {
  const path = INDUSTRY_PHOTOS[slug];
  if (!path) return null;
  return resizedImageUrl(`${WEBSITE_ORIGIN}${path}`, displayWidth);
}
