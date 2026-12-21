import { type GardenEvent, type Island, isSafeLink } from '@sporelore/core';
import { day, KIND_NAMES } from './describe.ts';

export type WorkList = {
  /** The button that opens and closes the list. */
  readonly button: HTMLButtonElement;
  readonly element: HTMLElement;
  close(): void;
  /** Opens the list at an island, as an address does when 3D cannot be drawn. */
  reveal(islandId: string): void;
};

export type ListOptions = {
  /**
   * Opens a piece of work in the garden. Without it, each piece of work is a
   * link to where it can be read, as when the garden cannot be drawn.
   */
  readonly open?: (eventId: string) => void;
  /** Opens the card of an island in the garden. */
  readonly openIsland?: (islandId: string) => void;
  /** Shown all the time, as the page itself, rather than behind a button. */
  readonly always?: boolean;
};

/**
 * All the work of the garden as a plain list: one section for each island,
 * newest work first. It is how the garden is used with a keyboard or a
 * screen reader, and what is left when 3D cannot be drawn.
 */
export function createList(
  page: Document,
  islands: readonly Island[],
  { open, openIsland, always = false }: ListOptions = {},
): WorkList {
  const panel = page.createElement('aside');
  panel.className = always ? 'sl-panel sl-list sl-flat' : 'sl-panel sl-list';
  panel.id = 'sl-list';
  panel.setAttribute('aria-label', 'All work');
  panel.hidden = !always;

  const button = page.createElement('button');
  button.type = 'button';
  button.className = 'sl-button';
  button.textContent = 'List';
  button.setAttribute('aria-controls', panel.id);
  button.setAttribute('aria-expanded', 'false');

  const show = (shown: boolean) => {
    panel.hidden = !shown;
    button.setAttribute('aria-expanded', String(shown));
  };
  button.addEventListener('click', () => {
    show(panel.hidden !== false);
    // The list opens where it is read: the focus moves to its first island.
    if (!panel.hidden) panel.querySelector('summary')?.focus();
  });
  panel.addEventListener('keydown', (event) => {
    if (always || event.key !== 'Escape') return;
    // Escape closes only this panel, not the card or anything behind it.
    event.stopPropagation();
    show(false);
    button.focus();
  });

  const heading = page.createElement('h2');
  heading.textContent = 'All work';
  panel.append(heading);
  const sections = new Map(
    islands.map((island) => [island.id, sectionOf(page, island, open, openIsland)]),
  );
  panel.append(...sections.values());

  return {
    button,
    element: panel,
    close: () => show(false),
    reveal(islandId) {
      const section = sections.get(islandId);
      if (!section) return;
      show(true);
      section.open = true;
      section.scrollIntoView?.({ block: 'start' });
      section.querySelector('summary')?.focus();
    },
  };
}

/**
 * An island that opens to show its work. The work is only put on the page
 * when the island is opened: a garden may hold thousands of pieces.
 */
function sectionOf(
  page: Document,
  island: Island,
  open: ((eventId: string) => void) | undefined,
  openIsland?: (islandId: string) => void,
): HTMLDetailsElement {
  const section = page.createElement('details');
  const summary = page.createElement('summary');
  const name = page.createElement('span');
  name.className = 'sl-name';
  name.textContent = island.name;
  const count = page.createElement('span');
  count.className = 'sl-count';
  count.textContent = island.events.length.toLocaleString('en');
  summary.append(name, count);
  section.append(summary);

  let filled = false;
  section.addEventListener('toggle', () => {
    if (filled || !section.open) return;
    filled = true;
    const list = page.createElement('ol');
    const newestFirst = [...island.events].sort((a, b) => b.date.localeCompare(a.date));
    list.append(...newestFirst.map((event) => itemOf(page, event, open)));
    // The card of the island, for whoever cannot tap its ground.
    if (openIsland) {
      const about = page.createElement('button');
      about.type = 'button';
      about.className = 'sl-island';
      about.textContent = `About ${island.name}`;
      about.addEventListener('click', () => openIsland(island.id));
      section.append(about);
    }
    if (isSafeLink(island.link)) {
      const link = linkTo(page, island.link, `Open ${island.name} ↗`);
      link.className = 'sl-island';
      section.append(link);
    }
    section.append(list);
  });
  return section;
}

function itemOf(
  page: Document,
  event: GardenEvent,
  open: ((eventId: string) => void) | undefined,
): HTMLLIElement {
  const item = page.createElement('li');
  const what = page.createElement('small');
  what.textContent = `${KIND_NAMES[event.kind].one} · ${day(event.date)}`;
  const title = page.createElement('span');
  title.textContent = event.title;

  let control: HTMLElement;
  if (open) {
    const button = page.createElement('button');
    button.type = 'button';
    button.addEventListener('click', () => open(event.id));
    control = button;
  } else if (isSafeLink(event.link)) {
    control = linkTo(page, event.link);
  } else {
    control = page.createElement('span');
  }
  control.classList.add('sl-work');
  control.append(what, title);
  item.append(control);
  return item;
}

function linkTo(page: Document, href: string, text?: string): HTMLAnchorElement {
  const link = page.createElement('a');
  link.href = href;
  link.target = '_blank';
  // The opened page cannot reach back into this one.
  link.rel = 'noopener noreferrer';
  if (text) link.textContent = text;
  return link;
}
