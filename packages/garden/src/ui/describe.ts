import {
  type EventKind,
  type GardenEvent,
  type Island,
  isSafeLink,
  SPECIES,
  speciesOf,
} from '@sporelore/core';

/** Something the card can point to: another event of the garden. */
export type Relation = { readonly id: string; readonly title: string };

/** One fact about the work, such as "Island: hello". */
export type Fact = { readonly label: string; readonly value: string };

export type Details = {
  /** What kind of work it is, such as "Pull request". */
  readonly kind: string;
  readonly title: string;
  readonly species: { readonly name: string; readonly latin: string; readonly note: string };
  readonly facts: readonly Fact[];
  /** Groups of related work, for example what it solved. */
  readonly related: readonly { readonly label: string; readonly events: readonly Relation[] }[];
  /** Where the work itself can be read. Only safe addresses. */
  readonly link?: { readonly text: string; readonly href: string };
};

export const KIND_NAMES: Readonly<Record<EventKind, { one: string; many: string }>> = {
  'pull-request': { one: 'Pull request', many: 'Pull requests' },
  issue: { one: 'Issue', many: 'Issues' },
  commit: { one: 'Commit', many: 'Commits' },
  review: { one: 'Review', many: 'Reviews' },
  release: { one: 'Release', many: 'Releases' },
};

/** "1 May 2026", the same for everyone, so a date does not move a day. */
export const day = (date: string): string =>
  new Date(date).toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  });

/** Everything the card says about an event, as text. */
export function describeEvent(eventId: string, islands: readonly Island[]): Details | undefined {
  const events = new Map(
    islands.flatMap((island) =>
      island.events.map((event) => [event.id, { event, island }] as const),
    ),
  );
  const found = events.get(eventId);
  if (!found) return undefined;
  const { event, island } = found;
  const species = SPECIES.find(({ id }) => id === speciesOf(event).id) ?? speciesOf(event);
  const relation = (id: string): Relation[] => {
    const other = events.get(id)?.event;
    return other ? [{ id, title: other.title }] : [];
  };
  const all = [...events.values()].map((entry) => entry.event);
  const parts = all.filter(({ belongsTo }) => belongsTo === event.id);

  return {
    kind: KIND_NAMES[event.kind].one,
    title: event.title,
    species: { name: species.name, latin: species.latin, note: species.note },
    facts: [
      { label: 'Island', value: island.name },
      { label: 'Date', value: day(event.date) },
      ...(event.size === undefined ? [] : [{ label: 'Changed', value: lines(event) }]),
      ...progressOf(event),
      ...(parts.length > 0 ? [{ label: 'Includes', value: partsOf(parts) }] : []),
    ],
    related: [
      { label: 'Solves', events: (event.solves ?? []).flatMap(relation) },
      {
        label: 'Solved by',
        events: all
          .filter(({ solves }) => solves?.includes(event.id))
          .flatMap(({ id }) => relation(id)),
      },
      { label: 'Part of', events: event.belongsTo === undefined ? [] : relation(event.belongsTo) },
    ].filter(({ events: list }) => list.length > 0),
    ...(isSafeLink(event.link)
      ? { link: { text: `Open on ${siteOf(event.link)}`, href: event.link } }
      : {}),
  };
}

const lines = ({ size = 0 }: GardenEvent): string =>
  `${size.toLocaleString('en')} ${size === 1 ? 'line' : 'lines'}`;

function progressOf({ progress }: GardenEvent): Fact[] {
  if (!progress) return [];
  if (progress.state === 'open') return [{ label: 'State', value: 'Still open' }];
  const state = progress.state === 'done' ? 'Done' : 'Given up';
  return [{ label: 'State', value: `${state} on ${day(progress.on)}` }];
}

function partsOf(parts: readonly GardenEvent[]): string {
  const counts = Map.groupBy(parts, ({ kind }) => kind);
  return [...counts]
    .map(([kind, list]) => {
      const name = KIND_NAMES[kind];
      return `${list.length} ${(list.length === 1 ? name.one : name.many).toLowerCase()}`;
    })
    .join(', ');
}

const siteOf = (link: string): string => new URL(link).hostname.replace(/^www\./, '');

/** Everything the card says about an island, as text. */
export type IslandDetails = {
  readonly name: string;
  readonly about?: string;
  readonly facts: readonly Fact[];
  /** Issues and pull requests still open, the newest ones first. */
  readonly open: readonly Relation[];
  /** How many are still open, also those not named. */
  readonly openTotal: number;
  /** Only safe addresses. */
  readonly links: readonly { readonly text: string; readonly href: string }[];
};

/** How many open pieces of work the card names. The rest are counted. */
export const OPEN_NAMED = 10;

const KIND_ORDER: readonly EventKind[] = ['commit', 'pull-request', 'review', 'issue', 'release'];

export function describeIsland(island: Island): IslandDetails {
  const { events } = island;
  const newestFirst = [...events].sort((a, b) => b.date.localeCompare(a.date));
  const open = newestFirst.filter(({ progress }) => progress?.state === 'open');
  const counts = Map.groupBy(events, ({ kind }) => kind);
  const [newest] = newestFirst;

  return {
    name: island.name,
    ...(island.about ? { about: island.about } : {}),
    facts: [
      ...(island.language ? [{ label: 'Language', value: island.language }] : []),
      { label: 'Began', value: day(island.date) },
      ...(newest ? [{ label: 'Last work', value: day(newest.date) }] : []),
      ...KIND_ORDER.flatMap((kind) => {
        const count = counts.get(kind)?.length ?? 0;
        return count === 0
          ? []
          : [{ label: KIND_NAMES[kind].many, value: count.toLocaleString('en') }];
      }),
      ...(island.partial ? [{ label: 'Shown', value: 'The newest work only' }] : []),
    ],
    open: open.slice(0, OPEN_NAMED).map(({ id, title }) => ({ id, title })),
    openTotal: open.length,
    links: [
      ...(isSafeLink(island.link)
        ? [{ text: `Open on ${siteOf(island.link)}`, href: island.link }]
        : []),
      ...(island.website && isSafeLink(island.website)
        ? [{ text: 'Website', href: island.website }]
        : []),
    ],
  };
}
