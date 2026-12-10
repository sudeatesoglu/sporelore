import { type GardenData, GardenDataError, readGardenData } from '@sporelore/core';

/**
 * Puts the garden into an element of the page and returns a function that
 * takes it away again. For now it only says what would grow; the scene itself
 * arrives with the next issues.
 *
 * @param json the text of a garden file. If it cannot be used, the visitor
 * reads why instead of looking at an empty page.
 */
export function mountGarden(host: HTMLElement, json: string): () => void {
  const message = host.ownerDocument.createElement('p');
  try {
    message.textContent = describeGarden(readGardenData(json));
  } catch (error) {
    if (!(error instanceof GardenDataError)) throw error;
    message.setAttribute('role', 'alert');
    message.textContent = error.message;
  }
  host.append(message);
  return () => message.remove();
}

function describeGarden({ owner, islands }: GardenData): string {
  const mushrooms = islands.reduce((sum, island) => sum + island.events.length, 0);
  if (mushrooms === 0) return 'Nothing has grown here yet.';
  return `${owner.name}: ${count(mushrooms, 'mushroom')} on ${count(islands.length, 'island')}.`;
}

const count = (n: number, thing: string): string => `${n} ${thing}${n === 1 ? '' : 's'}`;
