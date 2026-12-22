// @vitest-environment happy-dom
import type { Island } from '@sporelore/core';
import { describe, expect, it, vi } from 'vitest';
import { createList, RESULTS_SHOWN } from './list.ts';

const ISLANDS: Island[] = [
  {
    id: 'hello',
    name: 'hello',
    date: '2026-01-01T00:00:00Z',
    link: 'https://github.com/octocat/hello',
    events: [
      {
        id: 'old',
        kind: 'issue',
        title: 'the bell rings twice',
        date: '2026-05-01T00:00:00Z',
        link: 'https://github.com/octocat/hello/issues/1',
      },
      {
        id: 'new',
        kind: 'pull-request',
        title: 'ring once',
        date: '2026-05-02T00:00:00Z',
        link: 'https://github.com/octocat/hello/pull/2',
      },
      {
        id: 'odd',
        kind: 'commit',
        title: 'a link that is not safe',
        date: '2026-04-01T00:00:00Z',
        link: 'javascript:alert(1)',
      },
    ],
  },
  { id: 'quiet', name: 'quiet', date: '2026-01-01T00:00:00Z', link: 'nope', events: [] },
];

/** Opens an island the way a browser does: the toggle comes afterwards. */
const unfold = (section: HTMLDetailsElement | null | undefined) => {
  if (!section) throw new Error('no island');
  section.open = true;
  section.dispatchEvent(new Event('toggle'));
  return section;
};

describe('createList', () => {
  it('opens and closes from its button, and closes on Escape with the focus back', () => {
    const list = createList(document, ISLANDS, { open: () => {} });
    document.body.replaceChildren(list.button, list.element);
    expect(list.element.hidden).toBe(true);
    list.button.click();
    expect(list.element.hidden).toBe(false);
    expect(document.activeElement?.tagName).toBe('SUMMARY');
    expect(list.button.getAttribute('aria-expanded')).toBe('true');
    const behind = vi.fn();
    window.addEventListener('keydown', behind);
    list.element.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    window.removeEventListener('keydown', behind);
    // Escape closes the list only, not the card behind it.
    expect(behind).not.toHaveBeenCalled();
    expect(list.element.hidden).toBe(true);
    expect(document.activeElement).toBe(list.button);
    list.button.click();
    list.close();
    expect(list.button.getAttribute('aria-expanded')).toBe('false');
  });

  it('has an island for each island, with how much grew there', () => {
    const list = createList(document, ISLANDS);
    const islands = [...list.element.querySelectorAll('summary')].map((s) => s.textContent);
    expect(islands).toEqual(['hello3', 'quiet0']);
  });

  it('puts the work of an island on the page only when it is opened, newest first', () => {
    const list = createList(document, ISLANDS, { open: () => {} });
    const section = list.element.querySelector('details');
    expect(section?.querySelector('ol')).toBeNull();
    unfold(section);
    unfold(section);
    const works = [...(section?.querySelectorAll('.sl-work') ?? [])];
    expect(section?.querySelectorAll('ol')).toHaveLength(1);
    expect(works.map((work) => work.querySelector('span')?.textContent)).toEqual([
      'ring once',
      'the bell rings twice',
      'a link that is not safe',
    ]);
    expect(works[0]?.querySelector('small')?.textContent).toBe('Pull request · 2 May 2026');
  });

  it('opens work in the garden with a button when there is a garden', () => {
    const open = vi.fn();
    const list = createList(document, ISLANDS, { open });
    const section = unfold(list.element.querySelector('details'));
    const first = section.querySelector<HTMLButtonElement>('button.sl-work');
    first?.click();
    expect(open).toHaveBeenCalledWith('new');
  });

  it('links to the work itself when there is no garden, and never to an unsafe address', () => {
    const list = createList(document, ISLANDS, { always: true });
    expect(list.element.hidden).toBe(false);
    list.element.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    expect(list.element.hidden).toBe(false);
    const section = unfold(list.element.querySelector('details'));
    const links = [...section.querySelectorAll('a')];
    expect(links.map((link) => link.getAttribute('href'))).toEqual([
      'https://github.com/octocat/hello',
      'https://github.com/octocat/hello/pull/2',
      'https://github.com/octocat/hello/issues/1',
    ]);
    for (const link of links) expect(link.rel).toBe('noopener noreferrer');
    expect(section.querySelector('span.sl-work')?.textContent).toContain('not safe');
    // An island with an address that is not safe gets no link either.
    expect(unfold(list.element.querySelectorAll('details')[1]).querySelector('a')).toBeNull();
  });

  it('opens the card of an island with a button, when there is a garden', () => {
    const chosen: string[] = [];
    const list = createList(document, ISLANDS, {
      open: () => {},
      openIsland: (id) => chosen.push(id),
    });
    const section = unfold(list.element.querySelector('details'));
    const about = section.querySelector<HTMLButtonElement>('button.sl-island');
    expect(about?.textContent).toBe('About hello');
    about?.click();
    expect(chosen).toEqual(['hello']);
    const flat = createList(document, ISLANDS, { always: true });
    expect(
      unfold(flat.element.querySelector('details')).querySelector('button.sl-island'),
    ).toBeNull();
  });

  it('opens itself at an island', () => {
    const list = createList(document, ISLANDS, { open: () => {} });
    document.body.replaceChildren(list.element);
    list.reveal('quiet');
    const [first, second] = list.element.querySelectorAll('details');
    expect(list.element.hidden).toBe(false);
    expect(list.button.getAttribute('aria-expanded')).toBe('true');
    expect(second?.open).toBe(true);
    expect(first?.open).toBe(false);
    expect(document.activeElement).toBe(second?.querySelector('summary'));
    list.reveal('nowhere');
    expect(document.activeElement).toBe(second?.querySelector('summary'));
  });

  describe('search', () => {
    const type = (list: ReturnType<typeof createList>, text: string) => {
      const box = list.element.querySelector('input') as HTMLInputElement;
      box.value = text;
      box.dispatchEvent(new Event('input'));
      return box;
    };
    const titles = (list: ReturnType<typeof createList>) =>
      [...list.element.querySelectorAll('.sl-results li span')].map((span) => span.textContent);
    const told = (list: ReturnType<typeof createList>) =>
      list.element.querySelector('.sl-found')?.textContent;

    it('turns the list into what fits, and lights it up in the garden', () => {
      const found: (ReadonlySet<string> | undefined)[] = [];
      const list = createList(document, ISLANDS, {
        open: () => {},
        collectedAt: '2026-05-03T00:00:00Z',
        onFound: (ids) => found.push(ids),
      });
      list.search();
      type(list, 'once');
      expect(titles(list)).toEqual(['ring once']);
      expect(told(list)).toBe('Found 1 piece of work.');
      expect(list.element.querySelector('.sl-results small')?.textContent).toBe(
        'Pull request · hello · 2 May 2026',
      );
      expect([...list.element.querySelectorAll('details')].every((one) => one.hidden)).toBe(true);
      expect(found.at(-1)).toEqual(new Set(['new']));
      type(list, '');
      expect(list.element.querySelector<HTMLElement>('.sl-results')?.hidden).toBe(true);
      expect(list.element.querySelector('details')?.hidden).toBe(false);
      expect(told(list)).toBe('');
      expect(found.at(-1)).toBeUndefined();
    });

    it('says when nothing fits, and what to try', () => {
      const list = createList(document, ISLANDS, { open: () => {} });
      type(list, 'teapot');
      expect(titles(list)).toEqual([]);
      expect(told(list)).toBe(
        'Nothing matches “teapot”. Try a repository name, a number such as #12, or a species such as morel.',
      );
      type(list, 'x'.repeat(100));
      expect(told(list)).toContain(`“${'x'.repeat(40)}…”`);
    });

    it('filters by what is open and by the last seven days', () => {
      const list = createList(document, ISLANDS, {
        open: () => {},
        collectedAt: '2026-05-03T00:00:00Z',
      });
      const [open, recent] = list.element.querySelectorAll<HTMLButtonElement>('.sl-filter');
      open?.click();
      expect(open?.getAttribute('aria-pressed')).toBe('true');
      expect(told(list)).toBe('No work fits these filters.');
      open?.click();
      recent?.click();
      expect(titles(list)).toEqual(['ring once', 'the bell rings twice']);
    });

    it('names the islands that fit, and opens their card', () => {
      const chosen: string[] = [];
      const list = createList(document, ISLANDS, {
        open: () => {},
        openIsland: (id) => chosen.push(id),
      });
      type(list, 'quiet');
      expect(told(list)).toBe('Found 1 island and 0 pieces of work.');
      list.element.querySelector<HTMLButtonElement>('.sl-named button')?.click();
      expect(chosen).toEqual(['quiet']);
    });

    it('opens the island in the list when there is no garden', () => {
      const list = createList(document, ISLANDS, { always: true });
      document.body.replaceChildren(list.element);
      const box = type(list, 'hello');
      list.element.querySelector<HTMLButtonElement>('.sl-named button')?.click();
      expect(box.value).toBe('');
      expect(list.element.querySelector('details')?.open).toBe(true);
      // Without a garden, work found is a link to where it lives.
      type(list, 'ring');
      expect(list.element.querySelector('.sl-results a')?.getAttribute('href')).toBe(
        'https://github.com/octocat/hello/pull/2',
      );
    });

    it('shows many results a few at a time', () => {
      const many: Island[] = [
        {
          ...(ISLANDS[0] as Island),
          events: Array.from({ length: RESULTS_SHOWN + 3 }, (_, i) => ({
            id: `e${i}`,
            kind: 'commit' as const,
            title: `step ${i}`,
            date: '2026-05-01T00:00:00Z',
            link: 'https://github.com/octocat/hello',
          })),
        },
      ];
      const list = createList(document, many, { open: () => {} });
      document.body.replaceChildren(list.element);
      type(list, 'step');
      expect(titles(list)).toHaveLength(RESULTS_SHOWN);
      const more = list.element.querySelector<HTMLButtonElement>('.sl-results .sl-all');
      expect(more?.textContent).toBe('Show 3 more');
      more?.click();
      expect(titles(list)).toHaveLength(RESULTS_SHOWN + 3);
      expect(more?.hidden).toBe(true);
      expect(document.activeElement).toBe(
        list.element.querySelectorAll('.sl-results li button')[RESULTS_SHOWN],
      );
    });

    it('empties the search on Escape before it closes', () => {
      const list = createList(document, ISLANDS, { open: () => {} });
      document.body.replaceChildren(list.button, list.element);
      list.search();
      expect(list.element.hidden).toBe(false);
      const box = type(list, 'ring');
      expect(document.activeElement).toBe(box);
      box.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
      expect(box.value).toBe('');
      expect(list.element.hidden).toBe(false);
      box.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
      expect(list.element.hidden).toBe(true);
    });

    it('lets go of the search to show an island it is told to', () => {
      const list = createList(document, ISLANDS, { open: () => {} });
      document.body.replaceChildren(list.element);
      const box = type(list, 'ring');
      list.reveal('hello');
      expect(box.value).toBe('');
      expect(list.element.querySelector('details')?.hidden).toBe(false);
      expect(list.element.querySelector('details')?.open).toBe(true);
    });

    it('lets go of the filters too to show an island', () => {
      const list = createList(document, ISLANDS, { always: true });
      document.body.replaceChildren(list.element);
      const open = list.element.querySelector<HTMLButtonElement>('.sl-filter');
      open?.click();
      list.reveal('hello');
      expect(open?.getAttribute('aria-pressed')).toBe('false');
      expect(list.element.querySelector('details')?.hidden).toBe(false);
      expect(document.activeElement).toBe(list.element.querySelector('summary'));
    });

    it('dims the garden only while the list is open', () => {
      const found: (ReadonlySet<string> | undefined)[] = [];
      const list = createList(document, ISLANDS, {
        open: () => {},
        onFound: (ids) => found.push(ids),
      });
      document.body.replaceChildren(list.button, list.element);
      list.search();
      type(list, 'once');
      expect(found.at(-1)).toEqual(new Set(['new']));
      list.close();
      expect(found.at(-1)).toBeUndefined();
      list.button.click();
      expect(found.at(-1)).toEqual(new Set(['new']));
      // Opened again during a search, the list is read from its search box.
      expect(document.activeElement).toBe(list.element.querySelector('input'));
    });

    it('sends nothing anywhere on Enter', () => {
      const list = createList(document, ISLANDS, { open: () => {} });
      const sent = new Event('submit', { cancelable: true });
      list.element.querySelector('form')?.dispatchEvent(sent);
      expect(sent.defaultPrevented).toBe(true);
    });
  });
});
