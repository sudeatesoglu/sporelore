import { type GardenData, GardenDataError, placeGarden, readGardenData } from '@sporelore/core';
import { growOnFirstVisit } from './first-visit.ts';
import { type Mood, watchMood } from './mood.ts';
import { grownBetween } from './music/grown.ts';
import { createMusic, type Music } from './music/music.ts';
import { webAudioSynth } from './music/synth.ts';
import { drawPortraits } from './scene/portraits.ts';
import { createScene, type GardenScene } from './scene/scene.ts';
import { connectCard } from './ui/choices.ts';
import { PAGE, PANEL } from './ui/colours.ts';
import { createHint } from './ui/hint.ts';
import { createKey } from './ui/key.ts';
import { createList } from './ui/list.ts';
import { createMoodButton } from './ui/mood-button.ts';
import { createSoundButton } from './ui/sound-button.ts';
import { STYLES } from './ui/styles.ts';
import { createTimelineBar } from './ui/timeline-bar.ts';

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
  let music: Music | undefined;
  const button = createMoodButton(page, () => mood.toggle());
  const show = (now: Mood) => {
    frame.dataset['mood'] = now;
    frame.style.color = PAGE[now].text;
    frame.style.background = PAGE[now].background;
    frame.style.setProperty('--sl-text', PANEL[now].text);
    frame.style.setProperty('--sl-back', PANEL[now].background);
    button.show(now);
    scene?.setNight(now === 'night');
    music?.setNight(now === 'night');
  };
  const view = page.defaultView ?? globalThis.window;
  const mood = watchMood(view, show);
  show(mood.mood);
  let stopTime = () => {};
  const unmount = () => {
    stopTime();
    music?.dispose();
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
  const card = connectCard(frame, garden.islands, () => scene);
  try {
    scene = createScene(frame, placeGarden(garden), {
      collectedAt: garden.collectedAt,
      label: summary,
      night: mood.mood === 'night',
      onChoose: card.show,
    });
    const key = createKey(
      page,
      garden.islands,
      (kind) => scene?.highlight(kind),
      (species) => drawPortraits(species, page, { width: 128, height: 64 }),
    );
    // Every piece of work, for a keyboard or a screen reader: opening one shows
    // the garden as it is now, flies to it and opens its card.
    const list = createList(page, garden.islands, {
      open(eventId) {
        time.showNow();
        // Where the list and the card together would cover the garden, the
        // list steps aside, and closing the card leads back to its button.
        if (frame.clientWidth >= ROOM_FOR_BOTH) card.open(eventId);
        else {
          list.close();
          card.open(eventId, list.button);
        }
      },
    });
    // The key and the list share a place: one closes the other.
    key.button.addEventListener('click', () => list.close());
    list.button.addEventListener('click', () => key.close());
    const tools = page.createElement('div');
    tools.className = 'sl-tools';
    // The music needs its own context, made on the first click: browsers let
    // no page make sound before the visitor asks for it.
    const sound = createMusic(page, () => webAudioSynth(new AudioContext()));
    sound.setNight(mood.mood === 'night');
    music = sound;
    tools.append(
      createSoundButton(page, () => {
        sound.toggle();
        return sound.on;
      }),
      key.button,
      list.button,
      button.button,
    );
    // While the timeline moves forward, each piece of work that grows sounds.
    const between = grownBetween(garden.islands);
    let last = Number.POSITIVE_INFINITY;
    const time = createTimelineBar(page, scene.timeline, (moment) => {
      scene?.showUntil(moment);
      const now = moment ?? Number.POSITIVE_INFINITY;
      sound.grow(between(last, now));
      last = now;
    });
    stopTime = time.dispose;
    growOnFirstVisit(view, garden.owner.link, scene, time);
    const canvas = frame.querySelector('canvas');
    frame.append(styles(page), tools, key.element, list.element, time.element, card.element);
    if (canvas) frame.append(createHint(page, canvas));
  } catch (error) {
    // Some browsers have 3D switched off. The visitor still learns what is here.
    console.warn('The garden could not be drawn.', error);
    stopTime();
    stopTime = () => {};
    music?.dispose();
    music = undefined;
    scene?.dispose();
    scene = undefined;
    frame.replaceChildren(styles(page));
    frame.style.overflow = 'auto';
    showMessage(
      frame,
      `${summary} This browser cannot draw it in 3D, so here is all of it as a list.`,
    );
    frame.append(createList(page, garden.islands, { always: true }).element);
  }
  return unmount;
}

/** Pixels wide a garden must be to show the list and the card side by side. */
const ROOM_FOR_BOTH = 1100;

function styles(page: Document): HTMLStyleElement {
  const sheet = page.createElement('style');
  sheet.textContent = STYLES;
  return sheet;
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
