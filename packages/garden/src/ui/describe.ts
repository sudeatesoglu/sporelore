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

export type Details = {
  readonly title: string;
  readonly species: { readonly name: string; readonly latin: string; readonly note: string };
  /** Short lines of facts, each one complete. */
  readonly facts: readonly string[];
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
    title: event.title,
    species: { name: species.name, latin: species.latin, note: species.note },
    facts: [
      `${KIND_NAMES[event.kind].one} in ${island.name}`,
      day(event.date),
      ...(event.size === undefined ? [] : [lines(event)]),
      ...progressOf(event),
      ...(parts.length > 0 ? [partsOf(parts)] : []),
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
  `${size.toLocaleString('en')} ${size === 1 ? 'line' : 'lines'} changed`;

function progressOf({ progress }: GardenEvent): string[] {
  if (!progress) return [];
  if (progress.state === 'open') return ['Still open'];
  return [`${progress.state === 'done' ? 'Done' : 'Given up'} on ${day(progress.on)}`];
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
