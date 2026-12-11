export type Point = { readonly x: number; readonly y: number };
export type Box = Point & { readonly width: number; readonly height: number };

/** Room kept around a mushroom, so that it is not just barely beside the card. */
const ROOM = 32;

/**
 * How far the picture has to slide so that a point behind the card comes out
 * beside it, in the middle of the larger free space: above a sheet at the
 * bottom, or left of a card on the side. Nothing when the point is clear.
 */
export function slideOutOf(point: Point, card: Box): Point {
  const behind =
    point.x > card.x - ROOM &&
    point.x < card.x + card.width + ROOM &&
    point.y > card.y - ROOM &&
    point.y < card.y + card.height + ROOM;
  if (!behind) return { x: 0, y: 0 };
  return card.y > card.x ? { x: 0, y: card.y / 2 - point.y } : { x: card.x / 2 - point.x, y: 0 };
}
