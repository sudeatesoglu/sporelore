import { type GardenData, GardenDataError, placeGarden, readGardenData } from '@sporelore/core';
import { createScene } from './scene/scene.ts';

/**
 * Draws the garden into an element of the page and returns a function that
 * takes it away again. The garden fills the element, so the element needs a
 * size of its own.
 *
 * @param json the text of a garden file. If it cannot be used, the visitor
 * reads why instead of looking at an empty page.
 */
export function mountGarden(host: HTMLElement, json: string): () => void {
  let garden: GardenData;
  try {
    garden = readGardenData(json);
  } catch (error) {
    if (!(error instanceof GardenDataError)) throw error;
    return showMessage(host, error.message, 'alert');
  }

  const summary = describeGarden(garden);
  if (garden.islands.length === 0) return showMessage(host, summary);
  try {
    return createScene(host, placeGarden(garden), garden.collectedAt, summary).dispose;
  } catch (error) {
    // Some browsers have 3D switched off. The visitor still learns what is here.
    console.warn('The garden could not be drawn.', error);
    return showMessage(host, `${summary} This browser cannot draw it in 3D.`);
  }
}

function showMessage(host: HTMLElement, text: string, role?: 'alert'): () => void {
  const message = host.ownerDocument.createElement('p');
  if (role) message.setAttribute('role', role);
  message.textContent = text;
  host.append(message);
  return () => message.remove();
}

function describeGarden({ owner, islands }: GardenData): string {
  const mushrooms = islands.reduce((sum, island) => sum + island.events.length, 0);
  if (mushrooms === 0) return 'Nothing has grown here yet.';
  return `${owner.name}: ${count(mushrooms, 'mushroom')} on ${count(islands.length, 'island')}.`;
}

const count = (n: number, thing: string): string => `${n} ${thing}${n === 1 ? '' : 's'}`;
