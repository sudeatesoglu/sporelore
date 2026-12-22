// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { mountGarden, noIsland, onSearchKey } from './mount.ts';

const garden = (ownerName: string, titles: string[]) =>
  JSON.stringify({
    version: 1,
    collectedAt: '2026-05-02T00:00:00Z',
    owner: { name: ownerName, link: 'https://github.com/octocat' },
    islands: [
      {
        id: 'island',
        name: 'hello',
        date: '2026-04-01T00:00:00Z',
        link: 'https://github.com/octocat/hello',
        events: titles.map((title, i) => ({
          id: `event-${i}`,
          kind: 'commit',
          title,
          date: '2026-05-01T09:30:00Z',
          link: 'https://github.com/octocat/hello',
        })),
      },
    ],
  });

// The page in these tests cannot draw in 3D, like a browser where it is switched
// off. So they cover everything a visitor can read.
describe('mountGarden', () => {
  let host: HTMLElement;
  beforeEach(() => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    vi.spyOn(console, 'error').mockImplementation(() => {});
    host = document.createElement('div');
  });

  it('leaves the page as it found it', () => {
    host.innerHTML = '<span>mine</span>';
    const before = host.innerHTML;
    const unmount = mountGarden(host, garden('Octo', ['one']));
    expect(host.innerHTML).not.toBe(before);
    unmount();
    expect(host.innerHTML).toBe(before);
  });

  it('shows all the work as a list when it cannot be drawn', () => {
    mountGarden(host, garden('Octo', ['one', 'two']));
    expect(host.querySelector('p')?.textContent).toBe(
      'Octo: 2 mushrooms on 1 island. This browser cannot draw it in 3D, so here is all of it as a list.',
    );
    expect(host.querySelector('canvas')).toBeNull();
    const list = host.querySelector<HTMLElement>('.sl-list');
    expect(list?.hidden).toBe(false);
    expect(list?.querySelector('summary')?.textContent).toBe('hello2');
    expect(host.querySelector('style')?.textContent).toContain('.sl-list');
  });

  it('is calm about an empty garden', () => {
    mountGarden(host, JSON.stringify({ ...JSON.parse(garden('Octo', [])), islands: [] }));
    expect(host.textContent).toBe('Nothing has grown here yet.');
    expect(host.querySelector('[role=alert]')).toBeNull();
  });

  it('uses the mood the visitor chose last time', () => {
    localStorage.setItem('sporelore mood', 'night');
    mountGarden(host, garden('Octo', ['one']));
    expect(host.querySelector<HTMLElement>('[data-mood]')?.dataset['mood']).toBe('night');
    localStorage.clear();
  });

  it('explains a newer file instead of staying blank', () => {
    mountGarden(host, '{"version": 2}');
    expect(host.querySelector('[role=alert]')?.textContent).toContain('Update sporelore');
  });

  it('shows text from other people as text', () => {
    const name = '<img src=x onerror=alert(1)>';
    mountGarden(host, garden(name, ['one']));
    expect(host.querySelector('img')).toBeNull();
    expect(host.querySelector('p')?.textContent).toContain(name);
  });

  it('shows text from other people as text in an error too', () => {
    const id = '<img src=x onerror=alert(1)>';
    mountGarden(
      host,
      garden('Octo', ['one']).replace('"event-0"', JSON.stringify(id)).replace('commit', 'tree'),
    );
    expect(host.querySelector('img')).toBeNull();
    expect(host.querySelector('[role=alert]')?.textContent).toContain(id);
  });

  describe('with the address of an island', () => {
    const start = window.location.href;
    afterEach(() => window.history.replaceState(null, '', start));

    it('opens the list at that island when it cannot be drawn', () => {
      window.history.replaceState(null, '', '#hello');
      const unmount = mountGarden(host, garden('Octo', ['one']));
      expect(host.querySelector('details')?.open).toBe(true);
      unmount();
    });

    it('opens the list as always for an address that fits no island, and says so', () => {
      window.history.replaceState(null, '', '#nowhere');
      mountGarden(host, garden('Octo', ['one']));
      expect(host.querySelector('details')?.open).toBe(false);
      expect(host.querySelector('.sl-notice')?.textContent).toBe(
        'There is no island called nowhere.',
      );
    });

    it('follows a later link to an island in the list', () => {
      const unmount = mountGarden(host, garden('Octo', ['one']));
      expect(host.querySelector('details')?.open).toBe(false);
      window.history.replaceState(null, '', '#hello');
      window.dispatchEvent(new HashChangeEvent('hashchange'));
      expect(host.querySelector('details')?.open).toBe(true);
      unmount();
    });

    it('stops following the address when it is taken away', () => {
      const add = vi.spyOn(window, 'addEventListener');
      const remove = vi.spyOn(window, 'removeEventListener');
      const unmount = mountGarden(host, garden('Octo', ['one']));
      const follows = add.mock.calls.filter(([type]) => type === 'hashchange');
      expect(follows).toHaveLength(1);
      unmount();
      expect(remove.mock.calls.filter(([type]) => type === 'hashchange')).toHaveLength(1);
    });
  });

  it('repeats only the start of an address that fits no island', () => {
    expect(noIsland('tea')).toBe('There is no island called tea.');
    expect(noIsland('x'.repeat(200))).toBe(`There is no island called ${'x'.repeat(40)}….`);
  });

  it('goes to the search on "/", unless it is typed into something', () => {
    const go = vi.fn();
    const stop = onSearchKey(window, go);
    const press = (target: EventTarget, init: KeyboardEventInit = {}) => {
      const key = new KeyboardEvent('keydown', {
        key: '/',
        bubbles: true,
        cancelable: true,
        ...init,
      });
      target.dispatchEvent(key);
      return key;
    };
    const field = document.createElement('input');
    document.body.replaceChildren(field);
    expect(press(document.body).defaultPrevented).toBe(true);
    press(field);
    press(document.body, { metaKey: true });
    press(document.body, { key: 'a' });
    expect(go).toHaveBeenCalledOnce();
    stop();
    press(document.body);
    expect(go).toHaveBeenCalledOnce();
  });

  it('searches the list when it cannot be drawn, and "/" goes there', () => {
    document.body.replaceChildren(host);
    const unmount = mountGarden(host, garden('Octo', ['plant tea', 'water']));
    window.dispatchEvent(new KeyboardEvent('keydown', { key: '/' }));
    const box = host.querySelector('input');
    expect(document.activeElement).toBe(box);
    if (!box) throw new Error('no search');
    box.value = 'tea';
    box.dispatchEvent(new Event('input'));
    expect(host.querySelector('.sl-found')?.textContent).toBe('Found 1 piece of work.');
    unmount();
  });
});
