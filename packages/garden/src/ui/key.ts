import { type EventKind, type Island, type SpeciesId, speciesOf } from '@sporelore/core';
import { KIND_NAMES } from './describe.ts';

/** The order of the key: large mushrooms first. */
const KINDS: readonly EventKind[] = ['pull-request', 'issue', 'release', 'review', 'commit'];

/** Draws a small picture of each species; may fail when 3D is switched off. */
export type Portraits = (species: readonly SpeciesId[]) => ReadonlyMap<string, HTMLCanvasElement>;

export type Key = {
  /** The button that opens and closes the key. */
  readonly button: HTMLButtonElement;
  readonly element: HTMLElement;
  close(): void;
};

/**
 * The key shows what grows for each kind of work in this garden, with a
 * picture of its most common mushroom. Choosing a kind lets it stand out and
 * the rest shrink; "Show all" or choosing it again lets go.
 */
export function createKey(
  page: Document,
  islands: readonly Island[],
  highlight: (kind: EventKind | undefined) => void,
  portraits: Portraits,
): Key {
  const panel = page.createElement('aside');
  panel.className = 'sl-panel sl-key';
  panel.id = 'sl-key';
  panel.setAttribute('aria-label', 'Kinds of work');
  panel.hidden = true;

  const open = page.createElement('button');
  open.type = 'button';
  open.className = 'sl-button';
  open.textContent = 'Kinds';
  open.setAttribute('aria-controls', panel.id);
  open.setAttribute('aria-expanded', 'false');

  const events = islands.flatMap((island) => island.events);
  const kinds = KINDS.flatMap((kind) => {
    const ofKind = events.filter((event) => event.kind === kind);
    if (ofKind.length === 0) return [];
    const counts = Map.groupBy(ofKind, (event) => speciesOf(event));
    const [[common]] = [...counts].sort((a, b) => b[1].length - a[1].length) as [
      [ReturnType<typeof speciesOf>, unknown[]],
    ];
    return [{ kind, count: ofKind.length, species: common }];
  });

  const hint = page.createElement('p');
  hint.className = 'sl-eyebrow';
  hint.textContent = 'Tap a kind to find it';
  const list = page.createElement('ul');
  const all = page.createElement('button');
  all.type = 'button';
  all.className = 'sl-all';
  all.textContent = 'Show all';
  all.hidden = true;

  const pictures = new Map<string, HTMLElement>();
  const choices: HTMLButtonElement[] = [];
  let chosen: EventKind | undefined;
  const choose = (next: EventKind | undefined) => {
    chosen = next;
    for (const [i, choice] of choices.entries()) {
      choice.setAttribute('aria-pressed', String(kinds[i]?.kind === chosen));
    }
    all.hidden = chosen === undefined;
    highlight(chosen);
  };

  for (const { kind, count, species } of kinds) {
    const choice = page.createElement('button');
    choice.type = 'button';
    choice.className = 'sl-kind';
    choice.setAttribute('aria-pressed', 'false');
    const picture = page.createElement('span');
    picture.className = 'sl-picture';
    pictures.set(species.id, picture);
    const name = page.createElement('span');
    name.className = 'sl-name';
    name.textContent = KIND_NAMES[kind].many;
    const mushroom = page.createElement('small');
    mushroom.textContent = `such as ${species.name.toLowerCase()}`;
    name.append(mushroom);
    const number = page.createElement('span');
    number.className = 'sl-count';
    number.textContent = count.toLocaleString('en');
    choice.append(picture, name, number);
    choice.addEventListener('click', () => choose(chosen === kind ? undefined : kind));
    choices.push(choice);
    const item = page.createElement('li');
    item.append(choice);
    list.append(item);
  }
  all.addEventListener('click', () => choose(undefined));
  panel.append(hint, list, all);

  const show = (shown: boolean) => {
    panel.hidden = !shown;
    open.setAttribute('aria-expanded', String(shown));
  };
  panel.addEventListener('keydown', (event) => {
    if (event.key !== 'Escape') return;
    // Escape closes only this panel, not the card or anything behind it.
    event.stopPropagation();
    show(false);
    open.focus();
  });
  // The pictures are drawn the first time the key opens, not on every visit.
  let drawn = false;
  open.addEventListener('click', () => {
    show(panel.hidden !== false);
    // The key opens where it is read: the focus moves to its first kind.
    if (!panel.hidden) choices[0]?.focus();
    if (drawn || panel.hidden) return;
    drawn = true;
    try {
      for (const [id, canvas] of portraits(kinds.map(({ species }) => species.id))) {
        canvas.setAttribute('aria-hidden', 'true');
        pictures.get(id)?.append(canvas);
      }
    } catch {
      // Without 3D the key still works, only without pictures.
    }
  });
  return { button: open, element: panel, close: () => show(false) };
}
