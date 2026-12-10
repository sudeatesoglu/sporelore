import type { SpeciesId } from '@sporelore/core';
import { button } from './button.ts';
import type { Look } from './look.ts';
import { caesarsMushroom, flyAgaric, pantherCap } from './species/amanitas.ts';
import { brittlegill } from './species/brittlegill.ts';
import { chanterelle } from './species/chanterelle.ts';
import { glowingBonnet } from './species/glowing-bonnet.ts';
import { morel } from './species/morel.ts';
import { parasol } from './species/parasol.ts';
import { pennyBun } from './species/penny-bun.ts';
import { saffronMilkCap } from './species/saffron-milk-cap.ts';
import { scarletElfCup } from './species/scarlet-elf-cup.ts';
import { shaggyInkCap } from './species/shaggy-ink-cap.ts';
import {
  amethystDeceiver,
  commonBonnet,
  honeyFungus,
  sulphurTuft,
} from './species/small-clusters.ts';
import { turkeyTail } from './species/turkey-tail.ts';
import { woodBlewit } from './species/wood-blewit.ts';

export type LookId = SpeciesId | 'button';

/**
 * The look of every species, and of work that is still open. TypeScript reports
 * an error here when the species table has an entry without a look.
 */
export const LOOKS: Readonly<Record<LookId, Look>> = {
  button,
  'fly-agaric': flyAgaric,
  'caesars-mushroom': caesarsMushroom,
  'panther-cap': pantherCap,
  'penny-bun': pennyBun,
  parasol,
  'wood-blewit': woodBlewit,
  'shaggy-ink-cap': shaggyInkCap,
  morel,
  'saffron-milk-cap': saffronMilkCap,
  chanterelle,
  'scarlet-elf-cup': scarletElfCup,
  brittlegill,
  'honey-fungus': honeyFungus,
  'amethyst-deceiver': amethystDeceiver,
  'sulphur-tuft': sulphurTuft,
  'common-bonnet': commonBonnet,
  'glowing-bonnet': glowingBonnet,
  'turkey-tail': turkeyTail,
};
