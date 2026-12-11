import { describe, expect, it } from 'vitest';
import { contrast, PAGE, PANEL } from './ui-colours.ts';

describe('the colours of text', () => {
  it('measures contrast like WCAG does', () => {
    expect(contrast('#000000', '#ffffff')).toBeCloseTo(21);
    expect(contrast('#777777', '#777777')).toBeCloseTo(1);
  });

  it.each([
    ['panels by day', PANEL.day],
    ['panels at night', PANEL.night],
    ['the page by day', PAGE.day],
    ['the page at night', PAGE.night],
  ])('stay readable on %s', (_, { text, background }) => {
    expect(contrast(text, background)).toBeGreaterThanOrEqual(4.5);
  });
});
