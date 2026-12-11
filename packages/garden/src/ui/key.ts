import { type EventKind, type Island, speciesOf } from '@sporelore/core';
import { KIND_NAMES } from './describe.ts';

/** The order of the key: large mushrooms first. */
const KINDS: readonly EventKind[] = ['pull-request', 'issue', 'release', 'review', 'commit'];
/** How many species the key names for a kind before it only counts the rest. */
const NAMED = 3;

export type Key = {
  /** The button that opens and closes the key. */
  readonly button: HTMLButtonElement;
  readonly element: HTMLElement;
};

/**
 * The key explains what grows for each kind of work in this garden. Choosing a
 * kind lets it stand out; choosing it again lets go.
 */
export function createKey(
  page: Document,
  islands: readonly Island[],
  highlight: (kind: EventKind | undefined) => void,
): Key {
  const panel = page.createElement('aside');
  panel.className = 'sl-panel sl-key';
  panel.id = 'sl-key';
  panel.setAttribute('aria-label', 'Key');
  panel.hidden = true;

  const open = page.createElement('button');
  open.type = 'button';
  open.className = 'sl-button';
  open.textContent = 'Key';
  open.setAttribute('aria-controls', panel.id);
  open.setAttribute('aria-expanded', 'false');
  open.addEventListener('click', () => {
    panel.hidden = !panel.hidden;
    open.setAttribute('aria-expanded', String(!panel.hidden));
  });

  const events = islands.flatMap((island) => island.events);
  const title = page.createElement('h2');
  title.textContent = 'What grows here';
  const list = page.createElement('ul');
  const choices: HTMLButtonElement[] = [];
  let chosen: EventKind | undefined;
  for (const kind of KINDS) {
    const ofKind = events.filter((event) => event.kind === kind);
    if (ofKind.length === 0) continue;
    const choice = page.createElement('button');
    choice.type = 'button';
    choice.className = 'sl-button';
    choice.setAttribute('aria-pressed', 'false');
    const name = page.createElement('span');
    name.textContent = KIND_NAMES[kind].many;
    const count = page.createElement('span');
    count.textContent = ofKind.length.toLocaleString('en');
    choice.append(name, count);
    choice.addEventListener('click', () => {
      chosen = chosen === kind ? undefined : kind;
      for (const other of choices) {
        other.setAttribute('aria-pressed', String(other === choice && chosen === kind));
      }
      highlight(chosen);
    });
    choices.push(choice);

    const item = page.createElement('li');
    const species = page.createElement('small');
    species.textContent = speciesNames(ofKind.map((event) => speciesOf(event).name));
    item.append(choice, species);
    list.append(item);
  }
  const help = page.createElement('p');
  help.textContent = 'Choose a kind to let it stand out.';
  panel.append(title, list, help);
  return { button: open, element: panel };
}

/** "Fly agaric, Penny bun, Parasol and 2 more", most common first. */
function speciesNames(names: readonly string[]): string {
  const counts = Map.groupBy(names, (name) => name);
  const common = [...counts].sort((a, b) => b[1].length - a[1].length).map(([name]) => name);
  const rest = common.length - NAMED;
  return common.slice(0, NAMED).join(', ') + (rest > 0 ? ` and ${rest} more` : '');
}
