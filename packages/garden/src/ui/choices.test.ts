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
function setUp(mushroomAt: { x: number; y: number }, islands: readonly Island[] = ISLANDS) {
  const frame = document.createElement('div');
  document.body.replaceChildren(frame);
  vi.spyOn(frame, 'getBoundingClientRect').mockReturnValue(box(0, 0, 390, 844));
  const garden = {
    choose: vi.fn((id: string | undefined) => card.show(id)),
    whereIs: vi.fn(() => mushroomAt),
    slide: vi.fn(),
    flyTo: vi.fn(),
    flyToIsland: vi.fn(),
    whereIsIsland: vi.fn(() => mushroomAt),
  };
  const onIsland = vi.fn();
  const showNow = vi.fn();
  const card = connectCard(frame, islands, () => garden, { onIsland, showNow });
  frame.append(card.element);
  vi.spyOn(card.element, 'getBoundingClientRect').mockReturnValue(box(0, 464, 390, 380));
  return { card, garden, onIsland, showNow };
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

  it('opens work chosen from outside, flies to it, and gives the focus back on Escape', async () => {
    const { card, garden } = setUp({ x: 200, y: 600 });
    const from = document.createElement('button');
    document.body.append(from);
    from.focus();
    vi.useFakeTimers();
    try {
      card.open('pull');
      expect(garden.flyTo).toHaveBeenCalledWith('pull');
      expect(document.activeElement?.textContent).toBe('ring once');
      // Once the picture has flown there, the mushroom comes out from behind the card.
      vi.advanceTimersByTime(1000);
      expect(garden.slide).toHaveBeenCalled();
    } finally {
      vi.useRealTimers();
    }
    card.element.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    expect(card.element.hidden).toBe(true);
    expect(document.activeElement).toBe(from);
  });

  it('gives the focus to the place it is told to when the card closes', () => {
    const { card } = setUp({ x: 200, y: 100 });
    const back = document.createElement('button');
    document.body.append(back);
    card.open('pull', back);
    card.show(undefined);
    expect(document.activeElement).toBe(back);
  });

  it('moves the focus into the card when the work open already is opened again', () => {
    const { card } = setUp({ x: 200, y: 100 });
    card.show('pull');
    const from = document.createElement('button');
    document.body.append(from);
    from.focus();
    card.open('pull');
    expect(document.activeElement?.textContent).toBe('ring once');
  });

  it('does not give the focus back into a panel that was closed meanwhile', () => {
    const { card } = setUp({ x: 200, y: 100 });
    const panel = document.createElement('div');
    const from = document.createElement('button');
    panel.append(from);
    document.body.append(panel);
    from.focus();
    card.open('pull');
    panel.hidden = true;
    card.show(undefined);
    expect(document.activeElement).not.toBe(from);
  });

  it('does not slide when the card closed in the meantime', async () => {
    const { card, garden } = setUp({ x: 200, y: 600 });
    card.show('pull');
    card.show(undefined);
    await nextFrame();
    expect(garden.slide).not.toHaveBeenCalled();
  });

  describe('an island', () => {
    const later = () => new Promise((done) => setTimeout(done, 0));
    const withOpenIssue: Island[] = [
      {
        ...(ISLANDS[0] as Island),
        events: (ISLANDS[0] as Island).events.map((event) =>
          event.id === 'issue' ? { ...event, progress: { state: 'open' as const } } : event,
        ),
      },
    ];

    it('shows its card, tells which island it is, and closes', () => {
      const { card, onIsland } = setUp({ x: 0, y: 0 });
      card.showIsland('hello');
      expect(card.element.hidden).toBe(false);
      expect(card.element.getAttribute('aria-label')).toBe('Chosen island');
      expect(card.element.querySelector('h2')?.textContent).toBe('hello');
      expect(onIsland).toHaveBeenLastCalledWith(ISLANDS[0]);
      card.showIsland(undefined);
      expect(card.element.hidden).toBe(true);
      expect(onIsland).toHaveBeenLastCalledWith(undefined);
    });

    it('gives the focus back to the place it is told to', () => {
      const { card } = setUp({ x: 0, y: 0 });
      const back = document.createElement('button');
      document.body.append(back);
      card.showIsland('hello', true, back);
      card.element.querySelector<HTMLButtonElement>('.sl-close')?.click();
      expect(document.activeElement).toBe(back);
    });

    it('flies there and moves the focus into the card when asked', () => {
      const { card, garden } = setUp({ x: 0, y: 0 });
      card.showIsland('hello', true);
      expect(garden.flyToIsland).toHaveBeenCalledWith('hello');
      expect(document.activeElement).toBe(card.element.querySelector('h2'));
    });

    it('lets go of a chosen mushroom', () => {
      const { card, garden } = setUp({ x: 0, y: 0 });
      card.show('pull');
      card.showIsland('hello');
      expect(garden.choose).toHaveBeenCalledWith(undefined);
      expect(card.element.getAttribute('aria-label')).toBe('Chosen island');
    });

    it('leaves the island for work chosen on its card, shown as it is now', () => {
      const { card, garden, onIsland, showNow } = setUp({ x: 0, y: 0 }, withOpenIssue);
      card.showIsland('hello');
      card.element.querySelector<HTMLButtonElement>('.sl-related')?.click();
      expect(showNow).toHaveBeenCalledOnce();
      expect(garden.choose).toHaveBeenCalledWith('issue');
      expect(card.element.getAttribute('aria-label')).toBe('Chosen work');
      expect(onIsland).toHaveBeenLastCalledWith(undefined);
    });

    it('closes without choosing anything in the garden', () => {
      const { card, garden, onIsland } = setUp({ x: 0, y: 0 });
      card.showIsland('hello');
      card.element.querySelector<HTMLButtonElement>('.sl-close')?.click();
      expect(card.element.hidden).toBe(true);
      expect(garden.choose).not.toHaveBeenCalled();
      expect(onIsland).toHaveBeenLastCalledWith(undefined);
    });

    it('stays when a mushroom is let go of', () => {
      const { card } = setUp({ x: 0, y: 0 });
      card.showIsland('hello');
      card.show(undefined);
      expect(card.element.hidden).toBe(false);
    });

    it('ignores an island that does not exist', () => {
      const { card, onIsland } = setUp({ x: 0, y: 0 });
      card.showIsland('nowhere');
      card.showIsland(undefined);
      expect(card.element.hidden).toBe(true);
      expect(onIsland).not.toHaveBeenCalled();
    });

    it('is slid out from behind the card', async () => {
      const { card, garden } = setUp({ x: 200, y: 600 });
      card.showIsland('hello');
      await later();
      expect(garden.slide).toHaveBeenCalledWith(0, 232 - 600);
    });
  });
});
