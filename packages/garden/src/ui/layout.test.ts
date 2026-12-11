import { describe, expect, it } from 'vitest';
import { slideOutOf } from './layout.ts';

describe('slideOutOf', () => {
  const sheet = { x: 0, y: 500, width: 400, height: 300 };
  const side = { x: 900, y: 76, width: 360, height: 600 };

  it('leaves a mushroom alone that is already clear of the card', () => {
    expect(slideOutOf({ x: 200, y: 200 }, sheet)).toEqual({ x: 0, y: 0 });
    expect(slideOutOf({ x: 400, y: 300 }, side)).toEqual({ x: 0, y: 0 });
  });

  it('moves it up into the middle of the space above a sheet on a phone', () => {
    expect(slideOutOf({ x: 200, y: 650 }, sheet)).toEqual({ x: 0, y: -400 });
  });

  it('also moves one that would stand just at the edge of the sheet', () => {
    expect(slideOutOf({ x: 200, y: 490 }, sheet).y).toBeLessThan(0);
  });

  it('moves it to the left of a card at the side', () => {
    expect(slideOutOf({ x: 1000, y: 300 }, side)).toEqual({ x: -550, y: 0 });
  });
});
