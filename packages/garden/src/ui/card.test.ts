// @vitest-environment happy-dom
import { describe, expect, it } from 'vitest';
import { createCard } from './card.ts';
import type { Details } from './describe.ts';

const DETAILS: Details = {
  title: 'fix: ring once',
  species: { name: 'Penny bun', latin: 'Boletus edulis', note: 'A note.' },
  facts: ['Pull request in hello', '1 May 2026'],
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
    expect([...element.querySelectorAll('.sl-facts li')].map((li) => li.textContent)).toEqual(
      DETAILS.facts,
    );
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
});
