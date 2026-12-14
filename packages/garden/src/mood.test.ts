// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { MOOD_KEY, watchMood } from './mood.ts';

/** A device setting that a test can change. */
function fakeDevice(dark: boolean) {
  const listeners = new Set<() => void>();
  const query = {
    get matches() {
      return dark;
    },
    addEventListener: (_: string, listener: () => void) => listeners.add(listener),
    removeEventListener: (_: string, listener: () => void) => listeners.delete(listener),
  };
  vi.spyOn(window, 'matchMedia').mockReturnValue(query as unknown as MediaQueryList);
  return {
    switchTo(next: boolean) {
      dark = next;
      for (const listener of listeners) listener();
    },
    listening: () => listeners.size,
  };
}

describe('watchMood', () => {
  beforeEach(() => localStorage.clear());
  afterEach(() => localStorage.clear());

  it('starts with the setting of the device', () => {
    fakeDevice(true);
    expect(watchMood(window, () => {}).mood).toBe('night');
  });

  it('follows the device while the visitor has not chosen', () => {
    const device = fakeDevice(false);
    const changes: string[] = [];
    watchMood(window, (mood) => changes.push(mood));
    device.switchTo(true);
    expect(changes).toEqual(['night']);
  });

  it('remembers a choice for the next visit, and it wins over the device', () => {
    const device = fakeDevice(false);
    const first = watchMood(window, () => {});
    first.toggle();
    expect(first.mood).toBe('night');
    expect(localStorage.getItem(MOOD_KEY)).toBe('night');

    const changes: string[] = [];
    const next = watchMood(window, (mood) => changes.push(mood));
    expect(next.mood).toBe('night');
    device.switchTo(false);
    expect(changes).toEqual([]);
  });

  it('ignores a stored value it does not know', () => {
    fakeDevice(false);
    localStorage.setItem(MOOD_KEY, 'twilight');
    expect(watchMood(window, () => {}).mood).toBe('day');
  });

  it('still works when storage is switched off', () => {
    fakeDevice(false);
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('blocked');
    });
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('blocked');
    });
    const watch = watchMood(window, () => {});
    watch.toggle();
    expect(watch.mood).toBe('night');
  });

  it('stops listening when it is told to', () => {
    const device = fakeDevice(false);
    watchMood(window, () => {}).dispose();
    expect(device.listening()).toBe(0);
  });
});
