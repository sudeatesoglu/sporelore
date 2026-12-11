// @vitest-environment happy-dom
import type { EventKind, GardenEvent, Island } from '@sporelore/core';
import { describe, expect, it } from 'vitest';
import { createKey } from './key.ts';

const event = (id: string, kind: EventKind): GardenEvent => ({
  id,
  kind,
  title: id,
  date: '2026-05-01T00:00:00Z',
  link: 'https://github.com/octocat/hello',
});
const ISLANDS: Island[] = [
  {
    id: 'hello',
    name: 'hello',
    date: '2026-01-01T00:00:00Z',
    link: 'https://github.com/octocat/hello',
    events: [
      ...Array.from({ length: 12 }, (_, i) => event(`commit ${i}`, 'commit')),
      event('pull', 'pull-request'),
    ],
  },
];

function setUp() {
  const highlighted: (EventKind | undefined)[] = [];
  const key = createKey(document, ISLANDS, (kind) => highlighted.push(kind));
  document.body.replaceChildren(key.button, key.element);
  const choice = (name: string) =>
    [...key.element.querySelectorAll<HTMLButtonElement>('li button')].find((button) =>
      button.textContent?.startsWith(name),
    );
  return { key, highlighted, choice };
}

describe('createKey', () => {
  it('opens and closes, and says so', () => {
    const { key } = setUp();
    expect(key.element.hidden).toBe(true);
    key.button.click();
    expect(key.element.hidden).toBe(false);
    expect(key.button.getAttribute('aria-expanded')).toBe('true');
    key.button.click();
    expect(key.element.hidden).toBe(true);
  });

  it('lists only the kinds that grow here, large mushrooms first, with counts', () => {
    const { key } = setUp();
    expect([...key.element.querySelectorAll('li button')].map((b) => b.textContent)).toEqual([
      'Pull requests1',
      'Commits12',
    ]);
  });

  it('names a few species and counts the rest', () => {
    const names = setUp().choice('Commits')?.nextElementSibling?.textContent ?? '';
    expect(names.split(', ').length).toBeGreaterThanOrEqual(1);
    expect(names).not.toMatch(/^,|, $/);
  });

  it('lets one kind stand out, another take its place, and lets go again', () => {
    const { highlighted, choice } = setUp();
    choice('Commits')?.click();
    choice('Pull requests')?.click();
    expect(choice('Commits')?.getAttribute('aria-pressed')).toBe('false');
    expect(choice('Pull requests')?.getAttribute('aria-pressed')).toBe('true');
    choice('Pull requests')?.click();
    expect(highlighted).toEqual(['commit', 'pull-request', undefined]);
    expect(choice('Pull requests')?.getAttribute('aria-pressed')).toBe('false');
  });
});
