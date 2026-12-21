// @vitest-environment happy-dom
import type { Island } from '@sporelore/core';
import { afterEach, describe, expect, it } from 'vitest';
import { addressOf, readAddress, watchAddress } from './address.ts';

const island = (name: string): Island => ({
  id: `github:${name}`,
  name,
  date: '2026-05-01T00:00:00Z',
  link: `https://github.com/octocat/${name}`,
  events: [],
});
const islands = ['dawnping', 'my-repo', 'my.repo', 'my_repo', 'Tea', 'tea'].map(island);

describe('addressOf', () => {
  it('is the name after "#"', () => {
    expect(addressOf(island('dawnping'))).toBe('#dawnping');
  });

  it('keeps similar names apart', () => {
    const written = ['my-repo', 'my.repo', 'my_repo'].map((name) => addressOf(island(name)));
    expect(new Set(written).size).toBe(3);
  });

  it('writes other alphabets in their encoded form', () => {
    expect(addressOf(island('çay saati'))).toBe('#%C3%A7ay%20saati');
  });
});

describe('readAddress', () => {
  it('finds each island by its own address', () => {
    for (const each of islands) {
      expect(readAddress(addressOf(each), islands)).toEqual({ island: each });
    }
  });

  it('points to nothing without an address', () => {
    expect(readAddress('', islands)).toBeUndefined();
    expect(readAddress('#', islands)).toBeUndefined();
  });

  it('forgives capitals when only one island fits', () => {
    expect(readAddress('#DAWNPING', islands)).toEqual({ island: islands[0] });
  });

  it('does not guess between two islands that differ only in capitals', () => {
    expect(readAddress('#TEA', islands)).toEqual({ unknown: 'TEA' });
  });

  it('says which name matched no island', () => {
    expect(readAddress('#teapot', islands)).toEqual({ unknown: 'teapot' });
    expect(readAddress('#%E0%A4%A', islands)).toEqual({ unknown: '%E0%A4%A' });
  });
});

describe('watchAddress', () => {
  const start = window.location.href;
  afterEach(() => window.history.replaceState(null, '', start));

  it('reads the address the garden was opened with', () => {
    window.history.replaceState(null, '', '#my.repo');
    const address = watchAddress(window, islands, () => {});
    expect(address.first).toEqual({ island: islands[2] });
    address.dispose();
  });

  it('writes an address as a step back, and takes it away again', () => {
    const heard: unknown[] = [];
    const address = watchAddress(window, islands, (pointed) => heard.push(pointed));
    const steps = window.history.length;
    address.go(islands[0]);
    expect(window.location.hash).toBe('#dawnping');
    address.go(islands[0]);
    expect(window.history.length).toBe(steps + 1);
    address.go(undefined);
    expect(window.location.hash).toBe('');
    expect(heard).toEqual([]);
    address.dispose();
  });

  it('hears back, forward and links to another island', () => {
    const heard: unknown[] = [];
    const address = watchAddress(window, islands, (pointed) => heard.push(pointed));
    window.history.replaceState(null, '', '#tea');
    window.dispatchEvent(new HashChangeEvent('hashchange'));
    // The same step, told twice.
    window.dispatchEvent(new PopStateEvent('popstate'));
    window.history.replaceState(null, '', '#nowhere');
    window.dispatchEvent(new PopStateEvent('popstate'));
    expect(heard).toEqual([{ island: islands[5] }, { unknown: 'nowhere' }]);
    address.dispose();
    window.history.replaceState(null, '', '#Tea');
    window.dispatchEvent(new HashChangeEvent('hashchange'));
    expect(heard).toHaveLength(2);
  });

  it('makes a link with other capitals right, without a step of its own', () => {
    window.history.replaceState(null, '', '#DawnPing');
    const address = watchAddress(window, islands, () => {});
    const steps = window.history.length;
    address.go(islands[0]);
    expect(window.location.hash).toBe('#dawnping');
    expect(window.history.length).toBe(steps);
    address.dispose();
  });

  it('leaves an address of the page around the garden alone', () => {
    window.history.replaceState(null, '', '#contact');
    const address = watchAddress(window, islands, () => {});
    address.go(undefined);
    expect(window.location.hash).toBe('#contact');
    address.dispose();
  });
});
