import { type GardenData, GardenDataError, placeGarden, readGardenData } from '@sporelore/core';
import { growOnFirstVisit } from './first-visit.ts';
import { type Mood, watchMood } from './mood.ts';
import { grownBetween } from './music/grown.ts';
import { createMusic, type Music } from './music/music.ts';
import { webAudioSynth } from './music/synth.ts';
import { drawPortraits } from './scene/portraits.ts';
import { createScene, type GardenScene } from './scene/scene.ts';
import { type Pointed, watchAddress } from './ui/address.ts';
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
  let stopAddress = () => {};
  let stopSearchKey = () => {};
  const unmount = () => {
    stopTime();
    stopAddress();
    stopSearchKey();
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
  // Each island has an address of its own, which a CV can link to. Later
  // addresses that are no island's belong to the page around the garden.
  let followAddress = (pointed: Pointed) => {
    if (pointed && 'island' in pointed) {
      time?.showNow();
      card.showIsland(pointed.island.id, true);
    } else if (!pointed) card.showIsland(undefined);
  };
  const address = watchAddress(view, garden.islands, (pointed) => followAddress(pointed));
  stopAddress = address.dispose;
  const card = connectCard(frame, garden.islands, () => scene, {
    onIsland: address.go,
    showNow: () => time?.showNow(),
  });
  let time: ReturnType<typeof createTimelineBar> | undefined;
  try {
    scene = createScene(frame, placeGarden(garden), {
      collectedAt: garden.collectedAt,
      label: summary,
      night: mood.mood === 'night',
      onChoose: card.show,
      onChooseIsland: (islandId) => card.showIsland(islandId),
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
      collectedAt: garden.collectedAt,
      onFound: (found) => scene?.light(found),
      openIsland(islandId) {
        time?.showNow();
        if (frame.clientWidth >= ROOM_FOR_BOTH) card.showIsland(islandId, true);
        else {
          list.close();
          card.showIsland(islandId, true, list.button);
        }
      },
      open(eventId) {
        time?.showNow();
        // Where the list and the card together would cover the garden, the
        // list steps aside, and closing the card leads back to its button.
        if (frame.clientWidth >= ROOM_FOR_BOTH) card.open(eventId);
        else {
          list.close();
          card.open(eventId, list.button);
        }
      },
    });
    stopSearchKey = onSearchKey(view, () => {
      key.close();
      list.search();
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
    time = createTimelineBar(page, scene.timeline, (moment) => {
      scene?.showUntil(moment);
      const now = moment ?? Number.POSITIVE_INFINITY;
      sound.grow(between(last, now));
      last = now;
    });
    stopTime = time.dispose;
    const { first } = address;
    // Whoever follows a link to an island came to see that island, not the
    // whole garden growing.
    const toIsland = first !== undefined && 'island' in first;
    if (!toIsland) growOnFirstVisit(view, garden.owner.link, scene, time);
    const canvas = frame.querySelector('canvas');
    frame.append(styles(page), tools, key.element, list.element, time.element, card.element);
    if (canvas) frame.append(createHint(page, canvas));
    if (first && 'island' in first) card.showIsland(first.island.id, true);
    else if (first) tell(frame, noIsland(first.unknown));
  } catch (error) {
    // Some browsers have 3D switched off. The visitor still learns what is here.
    console.warn('The garden could not be drawn.', error);
    stopTime();
    stopTime = () => {};
    stopSearchKey();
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
    const list = createList(page, garden.islands, {
      always: true,
      collectedAt: garden.collectedAt,
    });
    frame.append(list.element);
    // Without the garden, an address opens the list at its island.
    followAddress = (pointed) => {
      if (pointed && 'island' in pointed) list.reveal(pointed.island.id);
    };
    const { first } = address;
    if (first && 'island' in first) list.reveal(first.island.id);
    else if (first) tell(frame, noIsland(first.unknown));
    stopSearchKey = onSearchKey(view, () => list.search());
  }
  return unmount;
}

/** A link can say anything after the #, so only the start of it is repeated. */
const NAME_SHOWN = 40;

export function noIsland(name: string): string {
  const shown = name.length > NAME_SHOWN ? `${name.slice(0, NAME_SHOWN)}…` : name;
  return `There is no island called ${shown}.`;
}

/** How long a short note stays, in milliseconds. */
const NOTE_STAYS = 8000;

/** A short note on top of the garden, read out by a screen reader. */
function tell(frame: HTMLElement, text: string): void {
  const page = frame.ownerDocument;
  frame.querySelector('.sl-notice')?.remove();
  const note = page.createElement('p');
  note.className = 'sl-panel sl-notice';
  note.setAttribute('role', 'status');
  note.textContent = text;
  frame.append(note);
  page.defaultView?.setTimeout(() => note.remove(), NOTE_STAYS);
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

/**
 * "/" goes to the search, as on GitHub, unless it is typed into something.
 * Gives back how to stop listening.
 */
export function onSearchKey(view: Window, go: () => void): () => void {
  const listen = (event: KeyboardEvent) => {
    if (event.key !== '/' || event.ctrlKey || event.metaKey || event.altKey) return;
    const target = event.target as HTMLElement | null;
    if (target?.closest?.('input, textarea, select, [contenteditable]')) return;
    event.preventDefault();
    go();
  };
  view.addEventListener('keydown', listen);
  return () => view.removeEventListener('keydown', listen);
}
