import type { Island } from '@sporelore/core';

/**
 * The address of an island is its name after "#", such as `#dawnping`. A name
 * holds no "/" or "=", which leaves room for other addresses later.
 */
export function addressOf(island: Pick<Island, 'name'>): string {
  return `#${encodeURIComponent(island.name)}`;
}

/** What an address points to: an island, a name that matches none, or nothing. */
export type Pointed = { readonly island: Island } | { readonly unknown: string } | undefined;

export function readAddress(hash: string, islands: readonly Island[]): Pointed {
  const written = hash.replace(/^#/, '');
  if (written === '') return undefined;
  let name: string;
  try {
    name = decodeURIComponent(written);
  } catch {
    return { unknown: written };
  }
  const exact = islands.find((island) => island.name === name);
  if (exact) return { island: exact };
  // A name typed by hand may differ in capitals. Only a single match counts,
  // so that two islands never share an address.
  const lower = name.toLowerCase();
  const near = islands.filter((island) => island.name.toLowerCase() === lower);
  const [only] = near;
  return near.length === 1 && only ? { island: only } : { unknown: name };
}

export type Address = {
  /** What the address pointed to when the garden was opened. */
  readonly first: Pointed;
  /** Writes the address of an island, or takes it away, as a step to go back to. */
  go(island: Island | undefined): void;
  dispose(): void;
};

/**
 * Follows the address of the page. `onChange` hears about back and forward,
 * and about a link to another island, but not about `go`. Taking an island's
 * address away leaves any other address, such as a heading of the page
 * around the garden, as it is.
 */
export function watchAddress(
  view: Window,
  islands: readonly Island[],
  onChange: (pointed: Pointed) => void,
): Address {
  let known = view.location.hash;
  const follow = () => {
    // Both events can tell about the same step.
    if (view.location.hash === known) return;
    known = view.location.hash;
    onChange(readAddress(known, islands));
  };
  view.addEventListener('hashchange', follow);
  view.addEventListener('popstate', follow);
  return {
    first: readAddress(known, islands),
    go(island) {
      const wanted = island ? addressOf(island) : '';
      if (wanted === known) return;
      const now = readAddress(known, islands);
      const atIsland = now !== undefined && 'island' in now;
      // An address that is no island's belongs to the page around the garden.
      if (!island && !atIsland) return;
      const { pathname, search } = view.location;
      const url = wanted || `${pathname}${search}`;
      // A link written with other capitals is only made right: it is not a
      // step of its own, or going back would lead to the same island again.
      if (island && atIsland && now.island.id === island.id)
        view.history.replaceState(null, '', url);
      else view.history.pushState(null, '', url);
      known = view.location.hash;
    },
    dispose() {
      view.removeEventListener('hashchange', follow);
      view.removeEventListener('popstate', follow);
    },
  };
}
