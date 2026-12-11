import type { SpeciesId } from '@sporelore/core';
import { button } from './button.ts';
import type { Look } from './look.ts';
import { caesarsMushroom, flyAgaric, pantherCap } from './species/amanitas.ts';
import { brittlegill } from './species/brittlegill.ts';
import { parasol } from './species/parasol.ts';
import { saffronMilkCap } from './species/saffron-milk-cap.ts';
import { shaggyInkCap } from './species/shaggy-ink-cap.ts';
import { woodBlewit } from './species/wood-blewit.ts';

export type LookId = SpeciesId | 'button';

/** The look of every species, and of work that is still open. */
export const LOOKS: Readonly<Partial<Record<LookId, Look>>> = {
  button,
  'fly-agaric': flyAgaric,
  'caesars-mushroom': caesarsMushroom,
  'panther-cap': pantherCap,
  parasol,
  'wood-blewit': woodBlewit,
  'shaggy-ink-cap': shaggyInkCap,
  'saffron-milk-cap': saffronMilkCap,
  brittlegill,
};
