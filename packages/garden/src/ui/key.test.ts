// @vitest-environment happy-dom
import type { EventKind, GardenEvent, Island } from '@sporelore/core';
import { describe, expect, it } from 'vitest';
import { createKey, type Portraits } from './key.ts';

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

function setUp(
  portraits: Portraits = (species) =>
    new Map(species.map((id) => [id, document.createElement('canvas')])),
) {
  const highlighted: (EventKind | undefined)[] = [];
  const drawn: string[][] = [];
  const key = createKey(
    document,
    ISLANDS,
    (kind) => highlighted.push(kind),
    (species) => {
      drawn.push([...species]);
      return portraits(species);
    },
  );
  document.body.replaceChildren(key.button, key.element);
  const choice = (name: string) =>
    [...key.element.querySelectorAll<HTMLButtonElement>('.sl-kind')].find((button) =>
      button.querySelector('.sl-name')?.textContent?.startsWith(name),
    );
  const all = key.element.querySelector('.sl-all') as HTMLButtonElement;
  return { key, highlighted, choice, all, drawn };
}

describe('createKey', () => {
  it('closes on Escape and gives the focus back to its button', () => {
    const key = createKey(
      document,
      ISLANDS,
      () => {},
      () => new Map(),
    );
    document.body.replaceChildren(key.button, key.element);
    key.button.click();
    expect(document.activeElement?.className).toBe('sl-kind');
    key.element.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
    expect(key.element.hidden).toBe(false);
    key.element.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    expect(key.element.hidden).toBe(true);
    expect(document.activeElement).toBe(key.button);
    key.button.click();
    key.close();
    expect(key.button.getAttribute('aria-expanded')).toBe('false');
  });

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
    const rows = [...key.element.querySelectorAll('.sl-kind')].map((row) => [
      row.querySelector('.sl-name')?.firstChild?.textContent,
      row.querySelector('.sl-count')?.textContent,
    ]);
    expect(rows).toEqual([
      ['Pull requests', '1'],
      ['Commits', '12'],
    ]);
  });

  it('draws a picture of the most common mushroom of each kind, once', () => {
    const { key, drawn } = setUp();
    key.button.click();
    key.button.click();
    key.button.click();
    expect(drawn).toHaveLength(1);
    expect(drawn[0]).toHaveLength(2);
    expect(key.element.querySelectorAll('.sl-picture canvas')).toHaveLength(2);
  });

  it('still works when pictures cannot be drawn', () => {
    const { key } = setUp(() => {
      throw new Error('no 3D');
    });
    key.button.click();
    expect(key.element.hidden).toBe(false);
    expect(key.element.querySelectorAll('.sl-picture canvas')).toHaveLength(0);
  });

  it('lets one kind stand out, another take its place, and shows all again', () => {
    const { highlighted, choice, all } = setUp();
    expect(all.hidden).toBe(true);
    choice('Commits')?.click();
    expect(all.hidden).toBe(false);
    choice('Pull requests')?.click();
    expect(choice('Commits')?.getAttribute('aria-pressed')).toBe('false');
    expect(choice('Pull requests')?.getAttribute('aria-pressed')).toBe('true');
    choice('Pull requests')?.click();
    choice('Commits')?.click();
    all.click();
    expect(highlighted).toEqual(['commit', 'pull-request', undefined, 'commit', undefined]);
    expect(all.hidden).toBe(true);
  });
});
