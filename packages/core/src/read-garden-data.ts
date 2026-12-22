import {
  EVENT_KINDS,
  GARDEN_VERSION,
  type GardenData,
  type GardenEvent,
  type Island,
  type Progress,
} from './garden-data.ts';

/** The data cannot be used. The message is written for people and names the place. */
export class GardenDataError extends Error {
  override readonly name = 'GardenDataError';
}

/** An object from the file, and how to call it in a message. */
type Item = { readonly where: string; readonly fields: Readonly<Record<string, unknown>> };

/**
 * Turns the text of a garden file into data that the rest of the code can
 * trust. The collector uses it before publishing and the page before drawing,
 * so both follow the same rules. Throws a GardenDataError at the first problem.
 */
export function readGardenData(json: string): GardenData {
  const garden = item(parse(json), 'The garden');
  checkVersion(garden.fields['version']);

  const data: GardenData = {
    version: GARDEN_VERSION,
    collectedAt: date(garden, 'collectedAt'),
    owner: readOwner(garden),
    ...optional(garden, 'partial', flag),
    islands: list(garden, 'islands').map(readIsland),
  };
  checkIds(data.islands);
  checkRelations(data.islands);
  return data;
}

function parse(json: string): unknown {
  try {
    return JSON.parse(json);
  } catch {
    throw new GardenDataError('The garden file is not valid JSON.');
  }
}

function checkVersion(version: unknown): void {
  if (version === GARDEN_VERSION) return;
  if (typeof version === 'number' && version > GARDEN_VERSION) {
    throw new GardenDataError(
      `The garden data has version ${version}, but this copy of sporelore only knows version ${GARDEN_VERSION}. Update sporelore to see this garden.`,
    );
  }
  throw new GardenDataError(
    `The garden data has no version that sporelore still reads. It needs "version": ${GARDEN_VERSION}. Collect the garden again.`,
  );
}

function readOwner(garden: Item): GardenData['owner'] {
  const owner = item(garden.fields['owner'], 'The owner');
  return { name: text(owner, 'name'), link: link(owner, 'link') };
}

function readIsland(value: unknown, index: number): Island {
  const island = named(value, 'Island', index);
  return {
    id: text(island, 'id'),
    name: text(island, 'name'),
    date: date(island, 'date'),
    link: link(island, 'link'),
    ...optional(island, 'about', text),
    ...optional(island, 'website', link),
    ...optional(island, 'language', text),
    ...optional(island, 'partial', flag),
    events: list(island, 'events').map((event, i) =>
      readEvent(named(event, `${island.where}, event`, i)),
    ),
  };
}

function readEvent(event: Item): GardenEvent {
  return {
    id: text(event, 'id'),
    kind: oneOf(event, 'kind', EVENT_KINDS),
    title: text(event, 'title'),
    date: date(event, 'date'),
    link: link(event, 'link'),
    ...optional(event, 'labels', texts),
    ...optional(event, 'size', wholeNumber),
    ...optional(event, 'progress', progress),
    ...optional(event, 'solves', texts),
    ...optional(event, 'belongsTo', text),
  };
}

function checkIds(islands: readonly Island[]): void {
  const islandIds = new Set<string>();
  const eventIds = new Set<string>();
  for (const island of islands) {
    const where = `Island ${quote(island.id)}`;
    if (islandIds.has(island.id)) throw new GardenDataError(`${where} is in the garden twice.`);
    islandIds.add(island.id);
    for (const { id } of island.events) {
      if (eventIds.has(id)) {
        throw new GardenDataError(`${where}, event ${quote(id)} is in the garden twice.`);
      }
      eventIds.add(id);
    }
  }
}

/**
 * Relations have to lead somewhere. "belongsTo" has a single level and stays on
 * its island, so the code that places mushrooms can never walk in a circle.
 */
function checkRelations(islands: readonly Island[]): void {
  const everywhere = new Set(islands.flatMap((island) => island.events.map(({ id }) => id)));
  for (const island of islands) {
    const here = new Map(island.events.map((event) => [event.id, event]));
    for (const event of island.events) {
      const where = `Island ${quote(island.id)}, event ${quote(event.id)}`;
      for (const id of event.solves ?? []) {
        if (id === event.id)
          throw new GardenDataError(`${where}: "solves" names the event itself.`);
        if (!everywhere.has(id)) {
          throw new GardenDataError(
            `${where}: "solves" names ${quote(id)}, which is not in the garden.`,
          );
        }
      }
      if (event.belongsTo === undefined) continue;
      const parent = here.get(event.belongsTo);
      if (!parent) {
        throw new GardenDataError(
          `${where}: "belongsTo" names ${quote(event.belongsTo)}, which is not on the same island.`,
        );
      }
      if (parent.belongsTo !== undefined) {
        throw new GardenDataError(
          `${where}: "belongsTo" names ${quote(parent.id)}, which belongs to another event itself.`,
        );
      }
    }
  }
}

const quote = (id: string): string => JSON.stringify(id);

function item(value: unknown, where: string): Item {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    throw new GardenDataError(`${where} has to be an object.`);
  }
  return { where, fields: value as Record<string, unknown> };
}

/** An item called by its id, or by its position while the id is unusable. */
function named(value: unknown, what: string, index: number): Item {
  const { fields } = item(value, `${what} ${index + 1}`);
  const { id } = fields;
  return { where: `${what} ${typeof id === 'string' && id ? quote(id) : index + 1}`, fields };
}

/** Reads a field only if it is there, and leaves it out of the result otherwise. */
function optional<Name extends string, Value>(
  from: Item,
  name: Name,
  read: (from: Item, name: Name) => Value,
): { [Key in Name]?: Value } {
  if (!Object.hasOwn(from.fields, name)) return {};
  return { [name]: read(from, name) } as { [Key in Name]?: Value };
}

function wrong({ where }: Item, name: string, expected: string): GardenDataError {
  return new GardenDataError(`${where}: "${name}" has to be ${expected}.`);
}

function text(from: Item, name: string): string {
  const value = from.fields[name];
  if (typeof value !== 'string' || value.trim() === '') throw wrong(from, name, 'text');
  return value;
}

function list(from: Item, name: string): readonly unknown[] {
  const value = from.fields[name];
  if (!Array.isArray(value)) throw wrong(from, name, 'a list');
  return value;
}

function texts(from: Item, name: string): readonly string[] {
  return list(from, name).map((value) => {
    if (typeof value !== 'string' || value.trim() === '')
      throw wrong(from, name, 'a list of texts');
    return value;
  });
}

function flag(from: Item, name: string): boolean {
  const value = from.fields[name];
  if (typeof value !== 'boolean') throw wrong(from, name, 'true or false');
  return value;
}

function wholeNumber(from: Item, name: string): number {
  const value = from.fields[name];
  if (typeof value !== 'number' || !Number.isSafeInteger(value) || value < 0) {
    throw wrong(from, name, 'a whole number, 0 or more');
  }
  return value;
}

function oneOf<Word extends string>(from: Item, name: string, words: readonly Word[]): Word {
  const word = words.find((known) => known === from.fields[name]);
  if (word === undefined) throw wrong(from, name, `one of: ${words.join(', ')}`);
  return word;
}

/**
 * One exact form in UTC, so that sorting the texts sorts the moments. Dates
 * that do not exist are refused; JavaScript would turn February 30 into March 2.
 */
function date(from: Item, name: string): string {
  const value = from.fields[name];
  if (typeof value === 'string' && /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\dZ$/.test(value)) {
    const time = Date.parse(value);
    if (!Number.isNaN(time) && new Date(time).toISOString() === value.replace('Z', '.000Z')) {
      return value;
    }
  }
  throw wrong(from, name, 'a real date like 2026-05-01T09:30:00Z');
}

/**
 * Links become clickable, so a "javascript:" address would run code in the
 * visitor's browser. A name before the host ("https://github.com@evil.example")
 * and a backslash are refused too, because they hide where the link leads.
 */
export function isSafeLink(text: string): boolean {
  return /^https:\/\/[a-z\d._-]+(:\d+)?([/?#][^\s\\]*)?$/i.test(text);
}

function link(from: Item, name: string): string {
  const value = from.fields[name];
  if (typeof value !== 'string' || !isSafeLink(value)) {
    throw wrong(from, name, 'a web address that starts with https://');
  }
  return value;
}

function progress(from: Item, name: string): Progress {
  const value = item(from.fields[name], `${from.where}: "${name}"`);
  const state = oneOf(value, 'state', ['open', 'done', 'dropped']);
  if (state !== 'open') return { state, on: date(value, 'on') };
  if (Object.hasOwn(value.fields, 'on')) {
    throw new GardenDataError(`${value.where} is open, so it cannot have an "on" date.`);
  }
  return { state };
}
