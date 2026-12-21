// @vitest-environment happy-dom
import { describe, expect, it, vi } from 'vitest';
import { createCard } from './card.ts';
import type { Details, IslandDetails } from './describe.ts';

const DETAILS: Details = {
  title: 'fix: ring once',
  species: { name: 'Penny bun', latin: 'Boletus edulis', note: 'A note.' },
  kind: 'Pull request',
  facts: [
    { label: 'Island', value: 'hello' },
    { label: 'Date', value: '1 May 2026' },
  ],
  related: [{ label: 'Solves', events: [{ id: 'issue', title: 'fix: the bell rings twice' }] }],
  link: { text: 'Open on github.com', href: 'https://github.com/octocat/hello/pull/1' },
};

function setUp() {
  const chosen: (string | undefined)[] = [];
  const card = createCard(document, (id) => chosen.push(id));
  document.body.replaceChildren(card.element);
  return { card, chosen, element: card.element };
}

describe('createCard', () => {
  it('stays out of sight until something is chosen', () => {
    expect(setUp().element.hidden).toBe(true);
  });

  it('shows what the work is and what it is', () => {
    const { card, element } = setUp();
    card.show(DETAILS);
    expect(element.hidden).toBe(false);
    expect(element.querySelector('h2')?.textContent).toBe('fix: ring once');
    expect(element.querySelector('[lang=la]')?.textContent).toBe('Boletus edulis');
    expect(element.querySelector('.sl-eyebrow')?.textContent).toBe('Pull request');
    expect(
      [...element.querySelectorAll('.sl-facts dt, .sl-facts dd')].map((e) => e.textContent),
    ).toEqual(['Island', 'hello', 'Date', '1 May 2026']);
  });

  it('opens the work in a new tab that cannot reach back', () => {
    const { card, element } = setUp();
    card.show(DETAILS);
    const link = element.querySelector('a');
    expect(link?.href).toBe('https://github.com/octocat/hello/pull/1');
    expect(link?.target).toBe('_blank');
    expect(link?.rel).toBe('noopener noreferrer');
  });

  it('has no link when there is none to offer', () => {
    const { card, element } = setUp();
    const { link: _, ...withoutLink } = DETAILS;
    card.show(withoutLink);
    expect(element.querySelector('a')).toBeNull();
  });

  it('follows a relation and closes', () => {
    const { card, chosen, element } = setUp();
    card.show(DETAILS);
    element.querySelector<HTMLButtonElement>('.sl-related')?.click();
    element.querySelector<HTMLButtonElement>('[aria-label=Close]')?.click();
    expect(chosen).toEqual(['issue', undefined]);
  });

  it('moves the focus only when asked to', () => {
    const { card, element } = setUp();
    card.show(DETAILS);
    expect(document.activeElement).not.toBe(element.querySelector('h2'));
    card.show(DETAILS, true);
    expect(document.activeElement).toBe(element.querySelector('h2'));
  });

  it('empties itself when hidden', () => {
    const { card, element } = setUp();
    card.show(DETAILS);
    card.hide();
    expect(element.hidden).toBe(true);
    expect(element.childElementCount).toBe(0);
  });

  describe('an island', () => {
    const ISLAND: IslandDetails = {
      name: 'hello',
      about: 'Rings when the tea is ready',
      facts: [{ label: 'Began', value: '1 January 2026' }],
      open: [{ id: 'issue', title: 'the bell rings twice' }],
      openTotal: 1,
      links: [{ text: 'Open on github.com', href: 'https://github.com/octocat/hello' }],
    };

    it('shows what the island is, its open work and its links', () => {
      const { card, chosen, element } = setUp();
      card.showIsland(ISLAND, '#hello');
      expect(element.hidden).toBe(false);
      expect(element.getAttribute('aria-label')).toBe('Chosen island');
      expect(element.querySelector('.sl-eyebrow')?.textContent).toBe('Island');
      expect(element.querySelector('h2')?.textContent).toBe('hello');
      expect(element.querySelector('.sl-note')?.textContent).toBe('Rings when the tea is ready');
      expect(element.querySelector('dd')?.textContent).toBe('1 January 2026');
      const link = element.querySelector('a');
      expect(link?.rel).toBe('noopener noreferrer');
      expect(element.querySelector('section h3')?.textContent).toBe('Still open: 1');
      element.querySelector<HTMLButtonElement>('.sl-related')?.click();
      expect(chosen).toEqual(['issue']);
    });

    it('says how many open ones it does not name', () => {
      const { card, element } = setUp();
      card.showIsland({ ...ISLAND, openTotal: 1234 }, '#hello');
      expect(element.querySelector('section h3')?.textContent).toBe(
        'Still open: the newest 1 of 1,234',
      );
    });

    it('leaves out what it does not have', () => {
      const { card, element } = setUp();
      card.showIsland({ name: 'quiet', facts: [], open: [], openTotal: 0, links: [] }, '#quiet');
      expect(element.querySelector('.sl-note')).toBeNull();
      expect(element.querySelector('section')).toBeNull();
      expect(element.querySelector('a')).toBeNull();
    });

    it('copies the full link to the island', async () => {
      const writeText = vi.fn(async () => {});
      vi.spyOn(navigator, 'clipboard', 'get').mockReturnValue({ writeText } as never);
      const { card, element } = setUp();
      card.showIsland(ISLAND, '#hello');
      const copy = element.querySelector<HTMLButtonElement>('.sl-copy');
      copy?.click();
      await Promise.resolve();
      await Promise.resolve();
      expect(writeText).toHaveBeenCalledWith(new URL('#hello', location.href).href);
      expect(copy?.textContent).toBe('Link copied');
    });

    it('shows the link when it cannot be copied', async () => {
      const writeText = vi.fn(async () => {
        throw new Error('not allowed');
      });
      vi.spyOn(navigator, 'clipboard', 'get').mockReturnValue({ writeText } as never);
      const { card, element } = setUp();
      card.showIsland(ISLAND, '#hello');
      const copy = element.querySelector<HTMLButtonElement>('.sl-copy');
      copy?.click();
      await new Promise((done) => setTimeout(done, 0));
      expect(copy?.textContent).toBe(new URL('#hello', location.href).href);
    });

    it('has no copy button where the clipboard cannot be used', () => {
      vi.spyOn(navigator, 'clipboard', 'get').mockReturnValue(undefined as never);
      const { card, element } = setUp();
      card.showIsland(ISLAND, '#hello');
      expect(element.querySelector('.sl-copy')).toBeNull();
    });
  });
});
