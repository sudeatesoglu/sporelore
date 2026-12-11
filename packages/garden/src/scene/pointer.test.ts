// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { watchPointer } from './pointer.ts';

describe('watchPointer', () => {
  let element: HTMLElement;
  let stop: () => void;
  const choose = vi.fn();
  const find = vi.fn((x: number) => (x < 100 ? 'mushroom' : undefined));

  const press = (type: string, x: number, change: PointerEventInit = {}) =>
    element.dispatchEvent(
      new PointerEvent(type, { clientX: x, clientY: 10, isPrimary: true, ...change }),
    );

  beforeEach(() => {
    element = document.createElement('div');
    document.body.append(element);
    stop = watchPointer(element, { find, choose });
  });
  afterEach(() => {
    stop();
    element.remove();
    choose.mockClear();
  });

  it('chooses what lies under a press that ends where it began', () => {
    press('pointerdown', 50);
    press('pointerup', 52);
    expect(choose).toHaveBeenCalledWith('mushroom');
  });

  it('chooses nothing when the press lands on nothing', () => {
    press('pointerdown', 150);
    press('pointerup', 150);
    expect(choose).toHaveBeenCalledWith(undefined);
  });

  it('does not choose when the garden was turned', () => {
    press('pointerdown', 50);
    press('pointerup', 90);
    expect(choose).not.toHaveBeenCalled();
  });

  it('ignores a second finger', () => {
    press('pointerdown', 50, { isPrimary: false });
    press('pointerup', 50, { isPrimary: false });
    expect(choose).not.toHaveBeenCalled();
  });

  it('lets go with Escape', () => {
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    expect(choose).toHaveBeenCalledWith(undefined);
  });

  it('stops listening when it is told to', () => {
    stop();
    press('pointerdown', 50);
    press('pointerup', 50);
    expect(choose).not.toHaveBeenCalled();
  });
});
