import { type EventKind, familiesOf, type Island } from '@sporelore/core';
import { OTHER_KIND, shareOf } from './focus.ts';
import type { Mushroom } from './mushrooms/grow.ts';
import { type Timeline, timelineOf } from './timeline.ts';

/**
 * What the visitor has asked to see: a chosen piece of work with its family,
 * a kind of work that stands out, and a moment in time. It knows how large
 * each mushroom and island should be, and draws nothing itself.
 */
export class GardenState {
  readonly timeline: Timeline;
  private readonly families: ReadonlyMap<string, ReadonlySet<string>>;
  private readonly islandOf: ReadonlyMap<string, string>;
  private readonly kindOf: ReadonlyMap<string, EventKind>;
  private readonly dateOf: ReadonlyMap<string, number>;
  /** When each island's first piece of work was done, by the island's number. */
  private readonly islandStarts: readonly number[];

  private chosenId: string | undefined;
  private familyNow: ReadonlySet<string> | undefined;
  private familyIslands: ReadonlySet<string> = new Set();
  private kind: EventKind | undefined;
  private found: ReadonlySet<string> | undefined;
  private moment: number | undefined;

  /**
   * `births` says when each cell of ground appears, over all islands in the
   * order of their land.
   */
  constructor(
    work: readonly Island[],
    private readonly births: readonly number[] = [],
  ) {
    const events = work.flatMap(({ id, events: list }) =>
      list.map((event) => ({ ...event, island: id })),
    );
    this.families = familiesOf(work);
    this.islandOf = new Map(events.map(({ id, island }) => [id, island]));
    this.kindOf = new Map(events.map(({ id, kind }) => [id, kind]));
    this.dateOf = new Map(events.map(({ id, date }) => [id, Date.parse(date)]));
    this.timeline = timelineOf([...this.dateOf.values()]);
    this.islandStarts = work.map(({ events: list }) =>
      Math.min(...list.map(({ id }) => this.dateOf.get(id) ?? 0)),
    );
  }

  get chosen(): string | undefined {
    return this.chosenId;
  }

  get family(): ReadonlySet<string> | undefined {
    return this.familyNow;
  }

  get until(): number | undefined {
    return this.moment;
  }

  /**
   * Chooses a piece of work, or nothing. Says whether the chosen work and
   * whether its family changed: a new family changes sizes and threads.
   */
  choose(eventId: string | undefined): { chosen: boolean; family: boolean } {
    const next = eventId === undefined ? undefined : this.families.get(eventId);
    const now = next && this.canChoose(eventId) ? eventId : undefined;
    if (now === this.chosenId) return { chosen: false, family: false };
    this.chosenId = now;
    const family = now === undefined ? undefined : next;
    if (family === this.familyNow) return { chosen: true, family: false };
    this.familyNow = family;
    this.familyIslands = new Set(
      [...(family ?? [])].flatMap((one) => this.islandOf.get(one) ?? []),
    );
    return { chosen: true, family: true };
  }

  /** Lets one kind stand out, or none. Says whether that changed anything. */
  highlight(kind: EventKind | undefined): boolean {
    if (kind === this.kind) return false;
    this.kind = kind;
    return true;
  }

  /** Lets the work a search found stand out, or stops. Says whether that changed anything. */
  light(found: ReadonlySet<string> | undefined): boolean {
    if (found === this.found) return false;
    this.found = found;
    return true;
  }

  /**
   * Shows the garden as it was at a moment, or as it is now. Lets go of a
   * chosen piece of work that had not been done yet. Says whether it changed.
   */
  showUntil(moment: number | undefined): boolean {
    if (moment === this.moment) return false;
    this.moment = moment;
    return true;
  }

  /** Whether a piece of work exists at the moment shown. */
  canChoose(eventId: string | undefined): boolean {
    return eventId !== undefined && this.growthOf(eventId) > 0;
  }

  /** The size a mushroom steps to for the chosen family and kind. */
  goalOf(mushroom: Mushroom): number {
    const kind = this.kindOf.get(mushroom.eventId);
    return (
      shareOf(mushroom, this.familyNow, this.familyIslands, (id) => this.islandOf.get(id)) *
      ((this.kind && kind !== this.kind) || (this.found && !this.found.has(mushroom.eventId))
        ? OTHER_KIND
        : 1)
    );
  }

  /** Whether a piece of work had been done at the moment shown: 1 or 0. */
  growthOf(eventId: string): number {
    if (this.moment === undefined) return 1;
    return this.timeline.grown(this.dateOf.get(eventId) ?? 0, this.moment) ? 1 : 0;
  }

  /** Whether an island had any work at the moment shown, by its number. */
  islandGrowth(island: number): number {
    if (this.moment === undefined) return 1;
    return this.timeline.grown(this.islandStarts[island] ?? 0, this.moment) ? 1 : 0;
  }

  /** Whether a cell of ground had appeared at the moment shown. */
  cellGrowth(cell: number): number {
    if (this.moment === undefined) return 1;
    return this.timeline.grown(this.births[cell] ?? 0, this.moment) ? 1 : 0;
  }
}
