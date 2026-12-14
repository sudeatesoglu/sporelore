/**
 * Shapes are cut at three levels of detail: for a close look, for the middle
 * distance and for far away. A mushroom a few pixels tall looks the same with a
 * tenth of its triangles.
 */
export const DETAILS = [1, 0.5, 0.12] as const;

/**
 * How finely a shape is cut into triangles: 1 for a mushroom seen up close, less
 * for one that is only a few pixels tall. The outline stays the same.
 */
export type Detail = number;

/** Fewer cuts for less detail, but never fewer than `least`. */
export const cuts = (count: number, detail: Detail, least = 3): number =>
  Math.max(least, Math.round(count * detail));

/** From this many pixels for a unit of the garden, the closer level is worth its triangles. */
export const CLOSE = 80;
export const MIDDLE = 20;

/** The level to draw at, from how many pixels one unit of the garden takes. */
export function levelFor(pixelsPerUnit: number): number {
  if (pixelsPerUnit >= CLOSE) return 0;
  return pixelsPerUnit >= MIDDLE ? 1 : 2;
}

/**
 * Shadows are drawn for the whole garden at once, also for what is out of the
 * picture. They come from simple shapes on a layer of their own that only the
 * sun sees.
 */
export const SHADOW_LAYER = 1;

/**
 * The level of detail for shadows. The sun draws them into a picture of its
 * own, about 4000 pixels wide, that covers the whole garden. In a larger
 * garden each pixel covers more ground and the shadows become coarser, so
 * the farthest shapes are enough. `reach` is how far the garden reaches from
 * its middle.
 */
export const shadowLevelFor = (reach: number): number => (reach > 50 ? 2 : 1);
