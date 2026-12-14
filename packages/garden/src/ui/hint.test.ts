// @vitest-environment happy-dom
import { describe, expect, it, vi } from 'vitest';
import { createHint } from './hint.ts';

const device = (coarse: boolean) =>
  vi.spyOn(window, 'matchMedia').mockReturnValue({ matches: coarse } as MediaQueryList);

describe('createHint', () => {
  it('tells a mouse how to move around', () => {
    device(false);
    expect(createHint(document, document.createElement('canvas')).textContent).toContain(
      'Right-drag to turn',
    );
  });

  it('tells a finger how to move around', () => {
    device(true);
    expect(createHint(document, document.createElement('canvas')).textContent).toContain('Pinch');
  });

  it('goes away when the garden is first moved', () => {
    device(false);
    const garden = document.createElement('canvas');
    const hint = createHint(document, garden);
    document.body.replaceChildren(garden, hint);
    garden.dispatchEvent(new Event('wheel'));
    expect(hint.isConnected).toBe(false);
  });
});
