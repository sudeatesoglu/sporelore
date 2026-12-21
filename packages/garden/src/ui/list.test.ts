// @vitest-environment happy-dom
import type { Island } from '@sporelore/core';
import { describe, expect, it, vi } from 'vitest';
import { createList } from './list.ts';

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
});
