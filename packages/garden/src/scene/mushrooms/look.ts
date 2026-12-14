import type { BufferGeometry } from 'three';
import type { Detail } from '../detail.ts';
import type { Surface } from '../skin.ts';

/** One piece of a mushroom, for example its cap. */
export type Part = {
  readonly shape: BufferGeometry;
  readonly surface: Surface;
  /** A fixed colour. Left out, the part has the colour of the single mushroom. */
  readonly colour?: string;
  /**
   * The farthest level of detail it is drawn at (see DETAILS), for parts too
   * small to see from further away: gills hide under the cap, thin stems below
   * a crowd of caps. Left out, it is always drawn.
   */
  readonly seenUntil?: 0 | 1;
};

/**
 * Everything that makes a species look like itself. Shapes stand on the ground
 * at height 0 and are about one unit wide, the size of a cell.
 */
export type Look = {
  /** Colours it has in nature. Every mushroom gets one of them, changed a little. */
  readonly colours: readonly string[];
  /**
   * Builds the shapes, as finely as `detail` asks. They are only built for
   * species that grow in the garden.
   */
  build(detail: Detail): readonly Part[];
};
