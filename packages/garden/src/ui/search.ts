import { type GardenEvent, type Island, SPECIES, speciesOf } from '@sporelore/core';
import { KIND_NAMES } from './describe.ts';

/** How far back "Last 7 days" reaches, from the day the garden was collected. */
const RECENT_DAYS = 7;
const DAY_MS = 24 * 60 * 60 * 1000;

/** A piece of work, ready to be searched. */
export type Entry = {
  readonly event: GardenEvent;
  readonly island: Island;
  /** Everything a visitor may type to find it, in plain letters. */
  readonly text: string;
  /** The number of an issue or pull request, read from its link. */
  readonly number?: number;
};

export type Filters = {
  /** Only issues and pull requests that are still open. */
  readonly open?: boolean;
  /** Only work of the last seven days before the garden was collected. */
  readonly recent?: boolean;
};

export type Found = {
  /** Islands whose name fits. Only asked for by words, not by filters. */
  readonly islands: readonly Island[];
  /** Work that fits, newest first. */
  readonly work: readonly Entry[];
};

/**
 * Plain letters: no capitals and no accents, so that "cay" finds "çay" and
 * "Morel" finds "morel". The Turkish dotless ı has no accent to take away.
 */
export function plain(text: string): string {
  return text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replaceAll('ı', 'i');
}

const NUMBER = /\/(?:issues|pull)\/(\d+)/;

/**
 * Prepares every piece of work once, so that each key pressed only compares
 * text that is ready.
 */
export function indexOf(islands: readonly Island[]): readonly Entry[] {
  return islands.flatMap((island) =>
    island.events.map((event) => {
      const kind = speciesOf(event);
      const species = SPECIES.find(({ id }) => id === kind.id) ?? kind;
      const number = NUMBER.exec(event.link)?.[1];
      const text = plain(
        [
          event.title,
          island.name,
          species.name,
          species.latin,
          KIND_NAMES[event.kind].one,
          ...(event.labels ?? []),
        ].join('\n'),
      );
      return number === undefined
        ? { event, island, text }
        : { event, island, text, number: Number(number) };
    }),
  );
}

/** Whether one word of a search fits a piece of work. */
function fits(entry: Entry, word: string): boolean {
  // "#12" asks for a number only. "12" may be a number or part of a title.
  if (word.startsWith('#')) {
    const wanted = Number(word.slice(1));
    return word.length > 1 && entry.number === wanted;
  }
  if (/^\d+$/.test(word) && entry.number === Number(word)) return true;
  return entry.text.includes(word);
}

/**
 * The islands and the work that fit every word typed and every filter. With
 * neither, nothing is searched for.
 */
export function search(
  entries: readonly Entry[],
  islands: readonly Island[],
  typed: string,
  filters: Filters,
  collectedAt: string,
): Found | undefined {
  const words = plain(typed).split(/\s+/).filter(Boolean);
  if (words.length === 0 && !filters.open && !filters.recent) return undefined;
  const since = Date.parse(collectedAt) - RECENT_DAYS * DAY_MS;
  const work = entries
    .filter(
      (entry) =>
        (!filters.open || entry.event.progress?.state === 'open') &&
        (!filters.recent || Date.parse(entry.event.date) >= since) &&
        words.every((word) => fits(entry, word)),
    )
    .sort((a, b) => b.event.date.localeCompare(a.event.date));
  const byName =
    words.length > 0 && !filters.open && !filters.recent
      ? islands.filter((island) => words.every((word) => plain(island.name).includes(word)))
      : [];
  return { islands: byName, work };
}
