import { type GardenData, GardenDataError, placeGarden, readGardenData } from '@sporelore/core';
import { type Mood, watchMood } from './mood.ts';
import { createScene, type GardenScene } from './scene/scene.ts';
import { createCard } from './ui/card.ts';
import { PAGE, PANEL } from './ui/colours.ts';
import { describeEvent } from './ui/describe.ts';
import { createKey } from './ui/key.ts';
import { slideOutOf } from './ui/layout.ts';
import { createMoodButton } from './ui/mood-button.ts';
import { STYLES } from './ui/styles.ts';

/**
 * Draws the garden into an element of the page and returns a function that
 * takes it away again. The garden fills the element, so the element needs a
 * size of its own.
 *
 * @param json the text of a garden file. If it cannot be used, the visitor
 * reads why instead of looking at an empty page.
 */
export function mountGarden(host: HTMLElement, json: string): () => void {
  const page = host.ownerDocument;
  const frame = page.createElement('div');
  frame.className = 'sl-frame';
  Object.assign(frame.style, { position: 'relative', width: '100%', height: '100%' });
  host.append(frame);

  let scene: GardenScene | undefined;
  const button = createMoodButton(page, () => mood.toggle());
  const show = (now: Mood) => {
    frame.dataset['mood'] = now;
    frame.style.color = PAGE[now].text;
    frame.style.background = PAGE[now].background;
    frame.style.setProperty('--sl-text', PANEL[now].text);
    frame.style.setProperty('--sl-back', PANEL[now].background);
    button.show(now);
    scene?.setNight(now === 'night');
  };
  const mood = watchMood(page.defaultView ?? globalThis.window, show);
  show(mood.mood);
  const unmount = () => {
    mood.dispose();
    scene?.dispose();
    frame.remove();
  };

  let garden: GardenData;
  try {
    garden = readGardenData(json);
  } catch (error) {
    if (!(error instanceof GardenDataError)) throw error;
    showMessage(frame, error.message, 'alert');
    return unmount;
  }

  const summary = describeGarden(garden);
  if (garden.islands.length === 0) {
    showMessage(frame, summary);
    return unmount;
  }
  // Following a relation on the card moves the focus along with it, so a
  // keyboard stays where the reading goes on.
  let following = false;
  const card = createCard(page, (eventId) => {
    following = eventId !== undefined;
    scene?.choose(eventId);
    following = false;
  });
  const showCard = (eventId: string | undefined) => {
    const details = eventId === undefined ? undefined : describeEvent(eventId, garden.islands);
    if (!details || eventId === undefined) {
      card.hide();
      return;
    }
    card.show(details, following);
    // Once the card has its place, the picture slides the mushroom out from
    // behind it.
    page.defaultView?.requestAnimationFrame(() => {
      const point = scene?.whereIs(eventId);
      if (!point || card.element.hidden) return;
      const outer = frame.getBoundingClientRect();
      const inner = card.element.getBoundingClientRect();
      const move = slideOutOf(point, {
        x: inner.left - outer.left,
        y: inner.top - outer.top,
        width: inner.width,
        height: inner.height,
      });
      if (move.x !== 0 || move.y !== 0) scene?.slide(move.x, move.y);
    });
  };
  try {
    scene = createScene(frame, placeGarden(garden), {
      collectedAt: garden.collectedAt,
      label: summary,
      night: mood.mood === 'night',
      onChoose: showCard,
    });
    const key = createKey(page, garden.islands, (kind) => scene?.highlight(kind));
    // The style sheet only comes with the garden: a message needs none.
    const styles = page.createElement('style');
    styles.textContent = STYLES;
    const tools = page.createElement('div');
    tools.className = 'sl-tools';
    tools.append(key.button, button.button);
    frame.append(styles, tools, key.element, card.element);
  } catch (error) {
    // Some browsers have 3D switched off. The visitor still learns what is here.
    console.warn('The garden could not be drawn.', error);
    showMessage(frame, `${summary} This browser cannot draw it in 3D.`);
  }
  return unmount;
}

function showMessage(host: HTMLElement, text: string, role?: 'alert'): void {
  const message = host.ownerDocument.createElement('p');
  if (role) message.setAttribute('role', role);
  Object.assign(message.style, { margin: '0', padding: '2rem' });
  message.textContent = text;
  host.append(message);
}

function describeGarden({ owner, islands }: GardenData): string {
  const mushrooms = islands.reduce((sum, island) => sum + island.events.length, 0);
  if (mushrooms === 0) return 'Nothing has grown here yet.';
  return `${owner.name}: ${count(mushrooms, 'mushroom')} on ${count(islands.length, 'island')}.`;
}

const count = (n: number, thing: string): string => `${n} ${thing}${n === 1 ? '' : 's'}`;
