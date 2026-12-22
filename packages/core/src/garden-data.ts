/**
 * The one format every source writes and the garden reads (ADR-0002).
 * docs/garden-data.md explains it for people who write a source or a file by hand.
 *
 * The number goes up when a page that knows the old format could not read the
 * new one: a new kind, or a field that is removed, required or means something
 * else. A new optional field does not need it, because unknown fields are ignored.
 */
export const GARDEN_VERSION = 1;

/** What an event can be, in the words its visitors already use. */
export const EVENT_KINDS = ['commit', 'issue', 'pull-request', 'review', 'release'] as const;
export type EventKind = (typeof EVENT_KINDS)[number];

export type GardenData = {
  readonly version: typeof GARDEN_VERSION;
  /** When the data was collected. */
  readonly collectedAt: string;
  readonly owner: { readonly name: string; readonly link: string };
  /** Some islands were left out. */
  readonly partial?: boolean;
  readonly islands: readonly Island[];
};

/** A place where related things grow: a repository, or later a blog. */
export type Island = {
  readonly id: string;
  readonly name: string;
  /** When it began. It decides who settles first, so it never changes. */
  readonly date: string;
  readonly link: string;
  readonly about?: string;
  readonly website?: string;
  /** What most of it is written in, such as "TypeScript". */
  readonly language?: string;
  /** Some events were left out. */
  readonly partial?: boolean;
  readonly events: readonly GardenEvent[];
};

export type GardenEvent = {
  /**
   * Unique in the garden, and the same forever: the mushroom's place and looks
   * come from it. It has to survive a new name or title.
   */
  readonly id: string;
  readonly kind: EventKind;
  /** Written by anyone, so it is plain text and never HTML. */
  readonly title: string;
  readonly date: string;
  readonly link: string;
  readonly labels?: readonly string[];
  /** How much changed, for example in lines. */
  readonly size?: number;
  /** Only for things that start open and come to an end, such as an issue. */
  readonly progress?: Progress;
  /** Ids of the events this one solved, on any island. */
  readonly solves?: readonly string[];
  /** Id of the larger piece of work it is part of, on the same island. */
  readonly belongsTo?: string;
};

/**
 * One value instead of an "open" flag next to an end date, so that "open, but
 * it ended in May" cannot be written down.
 */
export type Progress =
  { readonly state: 'open' } | { readonly state: 'done' | 'dropped'; readonly on: string };
