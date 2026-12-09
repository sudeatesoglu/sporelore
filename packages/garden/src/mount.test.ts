// @vitest-environment happy-dom
import { describe, expect, it } from 'vitest';
import { mountGarden } from './mount.ts';

describe('mountGarden', () => {
  it('leaves the page as it found it', () => {
    const host = document.createElement('div');
    host.innerHTML = '<span>mine</span>';
    const before = host.innerHTML;

    const unmount = mountGarden(host);
    expect(host.textContent).toContain('Nothing has grown here yet.');

    unmount();
    expect(host.innerHTML).toBe(before);
  });
});
