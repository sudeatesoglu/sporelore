import type { EventKind } from '../garden-data.ts';
import type { Work } from './work.ts';

export type Species = {
  /** Stays the same forever: events choose their species by it. */
  readonly id: string;
  readonly name: string;
  readonly latin: string;
  /** The kind of event it grows for. */
  readonly kind: EventKind;
  /** The work it stands for. */
  readonly work: readonly Work[];
  /** Whether it also grows when nobody said what the work was about. */
  readonly wild: boolean;
  /** How often it is chosen compared to others. 1 when left out. */
  readonly share?: number;
  /** Something true about the mushroom that hints at why it is here. */
  readonly note: string;
};

/**
 * Every species of the garden. To add one, add an entry here and its shape in
 * the scene; docs/species.md explains how. The rules that choose a species
 * (choose.ts) only read this table and name no mushroom.
 */
export const SPECIES = [
  // Pull requests: the large mushrooms.
  {
    id: 'fly-agaric',
    name: 'Fly agaric',
    latin: 'Amanita muscaria',
    kind: 'pull-request',
    work: ['feature'],
    wild: true,
    share: 2,
    note: 'The one everybody knows from stories.',
  },
  {
    id: 'caesars-mushroom',
    name: 'Caesar’s mushroom',
    latin: 'Amanita caesarea',
    kind: 'pull-request',
    work: ['feature'],
    wild: true,
    note: 'A treat since the days of ancient Rome.',
  },
  {
    id: 'panther-cap',
    name: 'Panther cap',
    latin: 'Amanita pantherina',
    kind: 'pull-request',
    work: ['feature'],
    wild: true,
    note: 'The brown relative of the fly agaric.',
  },
  {
    id: 'penny-bun',
    name: 'Penny bun',
    latin: 'Boletus edulis',
    kind: 'pull-request',
    work: ['fix', 'performance'],
    wild: true,
    note: 'Firm, reliable and always welcome.',
  },
  {
    id: 'parasol',
    name: 'Parasol',
    latin: 'Macrolepiota procera',
    kind: 'pull-request',
    work: ['docs'],
    wild: true,
    note: 'Stands so tall that you find it from far away.',
  },
  {
    id: 'wood-blewit',
    name: 'Wood blewit',
    latin: 'Lepista nuda',
    kind: 'pull-request',
    work: ['refactoring', 'style', 'chore'],
    wild: true,
    note: 'Turns fallen leaves into good soil.',
  },
  {
    id: 'shaggy-ink-cap',
    name: 'Shaggy ink cap',
    latin: 'Coprinus comatus',
    kind: 'pull-request',
    work: ['build', 'chore'],
    wild: true,
    note: 'Dissolves into black ink when its work is done.',
  },
  {
    id: 'morel',
    name: 'Morel',
    latin: 'Morchella esculenta',
    kind: 'pull-request',
    work: ['tests', 'ci'],
    wild: true,
    note: 'One of the first to appear in spring.',
  },

  // Issues: closed buttons that open when the issue is solved.
  {
    id: 'saffron-milk-cap',
    name: 'Saffron milk cap',
    latin: 'Lactarius deliciosus',
    kind: 'issue',
    work: ['fix'],
    wild: false,
    note: 'Bleeds orange milk when it is hurt.',
  },
  {
    id: 'chanterelle',
    name: 'Chanterelle',
    latin: 'Cantharellus cibarius',
    kind: 'issue',
    work: ['feature'],
    wild: true,
    share: 2,
    note: 'Smells of apricots, and people walk far to find it.',
  },
  {
    id: 'scarlet-elf-cup',
    name: 'Scarlet elf cup',
    latin: 'Sarcoscypha austriaca',
    kind: 'issue',
    work: ['feature'],
    wild: true,
    note: 'A bright red cup at the end of winter.',
  },
  {
    id: 'brittlegill',
    name: 'Brittlegill',
    latin: 'Russula',
    kind: 'issue',
    work: [
      'feature',
      'docs',
      'tests',
      'performance',
      'refactoring',
      'style',
      'build',
      'ci',
      'chore',
    ],
    wild: true,
    note: 'Comes in almost every colour.',
  },

  // Commits: small clusters.
  {
    id: 'honey-fungus',
    name: 'Honey fungus',
    latin: 'Armillaria mellea',
    kind: 'commit',
    work: ['feature'],
    wild: true,
    share: 2,
    note: 'Grows in crowds from one large network under the ground.',
  },
  {
    id: 'amethyst-deceiver',
    name: 'Amethyst deceiver',
    latin: 'Laccaria amethystina',
    kind: 'commit',
    work: ['feature'],
    wild: true,
    note: 'Deep violet when fresh, pale when it dries.',
  },
  {
    id: 'sulphur-tuft',
    name: 'Sulphur tuft',
    latin: 'Hypholoma fasciculare',
    kind: 'commit',
    work: ['fix'],
    wild: true,
    note: 'Takes over where wood has died.',
  },
  {
    id: 'common-bonnet',
    name: 'Common bonnet',
    latin: 'Mycena galericulata',
    kind: 'commit',
    work: ['docs'],
    wild: true,
    note: 'Small and delicate, and easy to overlook.',
  },

  // Reviews and releases have one species each.
  {
    id: 'glowing-bonnet',
    name: 'Glowing bonnet',
    latin: 'Mycena chlorophos',
    kind: 'review',
    work: [],
    wild: true,
    note: 'Shines green in the dark.',
  },
  {
    id: 'turkey-tail',
    name: 'Turkey tail',
    latin: 'Trametes versicolor',
    kind: 'release',
    work: [],
    wild: true,
    note: 'Grows on old stumps, in rings of many colours.',
  },
] as const satisfies readonly Species[];

/** The id of a species. The scene needs a shape for each of them. */
export type SpeciesId = (typeof SPECIES)[number]['id'];
