// @vitest-environment happy-dom
import type { Island } from '@sporelore/core';
import { describe, expect, it, vi } from 'vitest';
import { connectCard } from './choices.ts';

const ISLANDS: Island[] = [
  {
    id: 'hello',
    name: 'hello',
    date: '2026-01-01T00:00:00Z',
    link: 'https://github.com/octocat/hello',
    events: [
      {
        id: 'issue',
        kind: 'issue',
        title: 'the bell rings twice',
        date: '2026-05-01T00:00:00Z',
        link: 'https://github.com/octocat/hello/issues/1',
      },
      {
        id: 'pull',
        kind: 'pull-request',
        title: 'ring once',
        date: '2026-05-02T00:00:00Z',
        link: 'https://github.com/octocat/hello/pull/2',
        solves: ['issue'],
      },
    ],
  },
];

const box = (x: number, y: number, width: number, height: number) =>
  ({ left: x, top: y, width, height }) as DOMRect;
const nextFrame = () => new Promise((done) => requestAnimationFrame(done));

/** A garden on a phone: 390 wide, the card a sheet from 464 down. */
function setUp(mushroomAt: { x: number; y: number }) {
  const frame = document.createElement('div');
  document.body.replaceChildren(frame);
  vi.spyOn(frame, 'getBoundingClientRect').mockReturnValue(box(0, 0, 390, 844));
  const garden = {
    choose: vi.fn((id: string | undefined) => card.show(id)),
    whereIs: vi.fn(() => mushroomAt),
    slide: vi.fn(),
  };
  const card = connectCard(frame, ISLANDS, () => garden);
  frame.append(card.element);
  vi.spyOn(card.element, 'getBoundingClientRect').mockReturnValue(box(0, 464, 390, 380));
  return { card, garden };
}

describe('connectCard', () => {
  it('slides a mushroom out from behind the card', async () => {
    const { card, garden } = setUp({ x: 200, y: 600 });
    card.show('pull');
    await nextFrame();
    expect(card.element.querySelector('h2')?.textContent).toBe('ring once');
    expect(garden.slide).toHaveBeenCalledWith(0, 232 - 600);
  });

  it('leaves the picture alone when the mushroom is clear', async () => {
    const { card, garden } = setUp({ x: 200, y: 100 });
    card.show('pull');
    await nextFrame();
    expect(garden.slide).not.toHaveBeenCalled();
  });

  it('chooses in the garden what is chosen on the card, and follows with the focus', () => {
    const { card, garden } = setUp({ x: 200, y: 100 });
    card.show('pull');
    card.element.querySelector<HTMLButtonElement>('.sl-related')?.click();
    expect(garden.choose).toHaveBeenCalledWith('issue');
    expect(document.activeElement?.textContent).toBe('the bell rings twice');
  });

  it('closes when nothing is chosen or the work is unknown', () => {
    const { card } = setUp({ x: 200, y: 100 });
    card.show('pull');
    card.show(undefined);
    expect(card.element.hidden).toBe(true);
    card.show('missing');
    expect(card.element.hidden).toBe(true);
  });

  it('does not slide when the card closed in the meantime', async () => {
    const { card, garden } = setUp({ x: 200, y: 600 });
    card.show('pull');
    card.show(undefined);
    await nextFrame();
    expect(garden.slide).not.toHaveBeenCalled();
  });
});
