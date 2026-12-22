import { type GardenEvent, type Island, isSafeLink } from '@sporelore/core';
import { day, KIND_NAMES } from './describe.ts';
import { type Filters, indexOf, search } from './search.ts';

/** How many results are put on the page at a time. */
export const RESULTS_SHOWN = 50;

export type WorkList = {
  /** The button that opens and closes the list. */
  readonly button: HTMLButtonElement;
  readonly element: HTMLElement;
  close(): void;
  /** Opens the list at an island, as an address does when 3D cannot be drawn. */
  reveal(islandId: string): void;
  /** Opens the list with the focus in its search box. */
  search(): void;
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
  /** When the garden was collected: "Last 7 days" counts back from it. */
  readonly collectedAt?: string;
  /** Told which work a search found, or that nothing is searched for. */
  readonly onFound?: (eventIds: ReadonlySet<string> | undefined) => void;
};

/**
 * All the work of the garden as a plain list: one section for each island,
 * newest work first. It is how the garden is used with a keyboard or a
 * screen reader, and what is left when 3D cannot be drawn.
 */
export function createList(
  page: Document,
  islands: readonly Island[],
  {
    open,
    openIsland,
    always = false,
    collectedAt = new Date().toISOString(),
    onFound = () => {},
  }: ListOptions = {},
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

  // What a search found stands out in the garden only while the list that
  // says why is open.
  let lit: ReadonlySet<string> | undefined;
  const show = (shown: boolean) => {
    panel.hidden = !shown;
    button.setAttribute('aria-expanded', String(shown));
    onFound(shown ? lit : undefined);
  };
  button.addEventListener('click', () => {
    show(panel.hidden !== false);
    if (panel.hidden) return;
    // The list opens where it is read: at its search when one is going on,
    // otherwise at its first island.
    if (!results.hidden) box.focus();
    else panel.querySelector('summary')?.focus();
  });
  panel.addEventListener('keydown', (event) => {
    if (event.key !== 'Escape') return;
    // Escape first empties the search, and only then closes the list.
    if (event.target === box && box.value !== '') {
      event.stopPropagation();
      box.value = '';
      find();
      return;
    }
    if (always) return;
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

  // Search: the list becomes what fits the words typed and the filters.
  const form = page.createElement('form');
  form.className = 'sl-search';
  form.setAttribute('role', 'search');
  const box = page.createElement('input');
  box.type = 'search';
  box.setAttribute('aria-label', 'Search the work');
  box.placeholder = 'Title, #number, repository, species';
  box.autocomplete = 'off';
  box.spellcheck = false;
  const filters = page.createElement('div');
  filters.className = 'sl-filters';
  const chosen: { open: boolean; recent: boolean } = { open: false, recent: false };
  const filterButtons: HTMLButtonElement[] = [];
  const filterOf = (name: keyof Filters, text: string) => {
    const filter = page.createElement('button');
    filter.type = 'button';
    filter.className = 'sl-filter';
    filter.textContent = text;
    filter.setAttribute('aria-pressed', 'false');
    filter.addEventListener('click', () => {
      chosen[name] = !chosen[name];
      filter.setAttribute('aria-pressed', String(chosen[name]));
      find();
    });
    filterButtons.push(filter);
    return filter;
  };
  filters.append(filterOf('open', 'Open now'), filterOf('recent', 'Last 7 days'));
  form.append(box, filters);
  // Enter has nothing to send: the results are already there.
  form.addEventListener('submit', (event) => event.preventDefault());
  const told = page.createElement('p');
  told.className = 'sl-found';
  told.setAttribute('role', 'status');
  const results = page.createElement('div');
  results.className = 'sl-results';
  results.hidden = true;
  panel.append(form, told, results, ...sections.values());

  const entries = indexOf(islands);
  const find = () => {
    const found = search(entries, islands, box.value, chosen, collectedAt);
    for (const section of sections.values()) section.hidden = found !== undefined;
    results.hidden = found === undefined;
    results.replaceChildren();
    lit = found && new Set(found.work.map(({ event }) => event.id));
    if (!panel.hidden) onFound(lit);
    if (!found) {
      told.textContent = '';
      return;
    }
    told.textContent = foundText(found.islands.length, found.work.length, box.value);
    if (found.islands.length > 0) {
      const named = page.createElement('ol');
      named.className = 'sl-named';
      named.append(
        ...found.islands.map((island) =>
          islandItemOf(page, island, () => {
            if (openIsland) openIsland(island.id);
            else {
              box.value = '';
              find();
              reveal(island.id);
            }
          }),
        ),
      );
      results.append(named);
    }
    const list = page.createElement('ol');
    results.append(list);
    let shown = 0;
    const more = page.createElement('button');
    more.type = 'button';
    more.className = 'sl-all';
    const showMore = () => {
      const next = found.work.slice(shown, shown + RESULTS_SHOWN);
      list.append(...next.map(({ event, island }) => itemOf(page, event, open, island.name)));
      shown += next.length;
      const left = found.work.length - shown;
      more.hidden = left === 0;
      more.textContent = `Show ${Math.min(left, RESULTS_SHOWN)} more`;
    };
    more.addEventListener('click', () => {
      const first = shown;
      showMore();
      // The focus goes on to the first of the new results.
      list.children[first]?.querySelector<HTMLElement>('button, a')?.focus();
    });
    showMore();
    results.append(more);
  };
  box.addEventListener('input', find);

  const reveal = (islandId: string) => {
    const section = sections.get(islandId);
    if (!section) return;
    show(true);
    section.open = true;
    section.scrollIntoView?.({ block: 'start' });
    section.querySelector('summary')?.focus();
  };

  return {
    button,
    element: panel,
    close: () => show(false),
    reveal(islandId) {
      if (!results.hidden) {
        box.value = '';
        chosen.open = false;
        chosen.recent = false;
        for (const filter of filterButtons) filter.setAttribute('aria-pressed', 'false');
        find();
      }
      reveal(islandId);
    },
    search() {
      show(true);
      box.focus();
      box.select();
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
  /** The island it is on, for work shown outside its island. */
  where?: string,
): HTMLLIElement {
  const item = page.createElement('li');
  const what = page.createElement('small');
  what.textContent = [KIND_NAMES[event.kind].one, where, day(event.date)]
    .filter(Boolean)
    .join(' · ');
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

/** An island whose name fits a search. */
function islandItemOf(page: Document, island: Island, choose: () => void): HTMLLIElement {
  const item = page.createElement('li');
  const button = page.createElement('button');
  button.type = 'button';
  button.className = 'sl-work';
  const what = page.createElement('small');
  const count = island.events.length;
  what.textContent = `Island · ${count.toLocaleString('en')} ${count === 1 ? 'piece' : 'pieces'} of work`;
  const name = page.createElement('span');
  name.textContent = island.name;
  button.append(what, name);
  button.addEventListener('click', choose);
  item.append(button);
  return item;
}

/** What a search found, read out by a screen reader as it changes. */
function foundText(islands: number, work: number, typed: string): string {
  if (islands === 0 && work === 0) {
    const words = typed.trim();
    if (words === '') return 'No work fits these filters.';
    const shown = words.length > 40 ? `${words.slice(0, 40)}…` : words;
    return `Nothing matches “${shown}”. Try a repository name, a number such as #12, or a species such as morel.`;
  }
  const parts = [
    ...(islands > 0 ? [`${islands} ${islands === 1 ? 'island' : 'islands'}`] : []),
    `${work.toLocaleString('en')} ${work === 1 ? 'piece' : 'pieces'} of work`,
  ];
  return `Found ${parts.join(' and ')}.`;
}
