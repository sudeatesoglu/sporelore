import type { BufferGeometry } from 'three';
import type { Surface } from '../skin.ts';

/** One piece of a mushroom, for example its cap. */
export type Part = {
  readonly shape: BufferGeometry;
  readonly surface: Surface;
  /** A fixed colour. Left out, the part has the colour of the single mushroom. */
  readonly colour?: string;
};

/**
 * Everything that makes a species look like itself. Shapes stand on the ground
 * at height 0 and are about one unit wide, the size of a cell.
 */
export type Look = {
  /** Colours it has in nature. Every mushroom gets one of them, changed a little. */
  readonly colours: readonly string[];
  /** Builds the shapes. They are only built for species that grow in the garden. */
  build(): readonly Part[];
};
