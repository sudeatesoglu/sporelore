import type { GardenEvent } from '../garden-data.ts';
import { randomFrom } from '../random.ts';
import { SPECIES, type Species } from './table.ts';
import { workOf } from './work.ts';

/**
 * Chooses the species an event grows into. The kind of event and the work it
 * was about decide the family. Within a family the id of the event decides, so
 * the same event is always the same mushroom. Work without a known type is a
 * surprise from the wild species of its kind.
 */
export function speciesOf(event: GardenEvent): (typeof SPECIES)[number] {
  return chooseSpecies(event, SPECIES);
}

/** The same for any table, so that tests can add a species. */
export function chooseSpecies<Entry extends Species>(
  event: GardenEvent,
  table: readonly Entry[],
): Entry {
  const work = workOf(event);
  const sameKind = table.filter(({ kind }) => kind === event.kind);
  const family = sameKind.filter((species) => work !== undefined && species.work.includes(work));
  return favourite(event.id, family.length > 0 ? family : sameKind.filter(({ wild }) => wild));
}

/**
 * Every species gets a number for this event, and the highest one wins. A new
 * species can only win events for itself and changes no other choice. Counting
 * through the list ("number 7 of 12") would mix up every garden each time the
 * list gets longer. This is known as rendezvous hashing.
 */
function favourite<Entry extends Species>(eventId: string, family: readonly Entry[]): Entry {
  let best: Entry | undefined;
  let bestScore = -1;
  for (const species of family) {
    for (let draw = 0; draw < (species.share ?? 1); draw++) {
      const score = randomFrom(`${eventId} ${species.id} ${draw}`)();
      if (score > bestScore) [best, bestScore] = [species, score];
    }
  }
  if (!best) throw new Error('This kind of event has no wild species.');
  return best;
}
