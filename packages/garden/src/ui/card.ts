import type { Details, IslandDetails } from './describe.ts';

export type Card = {
  readonly element: HTMLElement;
  /** Shows these details, and moves the focus into the card if asked. */
  show(details: Details, focus?: boolean): void;
  /** Shows an island. `address` is the link to it, for copying. */
  showIsland(details: IslandDetails, address: string, focus?: boolean): void;
  hide(): void;
};

/**
 * The card about the chosen work. `choose` is called with another event when
 * the visitor follows a relation, and with nothing when they close the card.
 */
export function createCard(page: Document, choose: (eventId: string | undefined) => void): Card {
  const card = page.createElement('aside');
  card.className = 'sl-panel sl-card';
  card.setAttribute('aria-label', 'Chosen work');
  card.hidden = true;
  card.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') choose(undefined);
  });

  const make = <Tag extends keyof HTMLElementTagNameMap>(
    tag: Tag,
    text?: string,
    className?: string,
  ): HTMLElementTagNameMap[Tag] => {
    const element = page.createElement(tag);
    if (text !== undefined) element.textContent = text;
    if (className) element.className = className;
    return element;
  };

  const closeButton = () => {
    const close = make('button', '×', 'sl-button sl-close');
    close.type = 'button';
    close.setAttribute('aria-label', 'Close');
    close.addEventListener('click', () => choose(undefined));
    return close;
  };
  const factsOf = (facts: Details['facts']) => {
    const list = make('dl', undefined, 'sl-facts');
    for (const { label, value } of facts) list.append(make('dt', label), make('dd', value));
    return list;
  };
  const groupOf = (label: string, events: Details['related'][number]['events']) => {
    const group = make('section');
    const list = make('ul');
    list.append(
      ...events.map(({ id, title: name }) => {
        const item = make('li');
        const button = make('button', name, 'sl-related');
        button.type = 'button';
        button.addEventListener('click', () => choose(id));
        item.append(button);
        return item;
      }),
    );
    group.append(make('h3', label, 'sl-eyebrow'), list);
    return group;
  };
  const linkOf = ({ text, href }: { text: string; href: string }) => {
    const link = make('a', `${text} ↗`, 'sl-open');
    link.href = href;
    link.target = '_blank';
    // The opened page cannot reach back into this one.
    link.rel = 'noopener noreferrer';
    return link;
  };
  const open = (title: HTMLElement, focus: boolean, label: string) => {
    card.setAttribute('aria-label', label);
    card.hidden = false;
    card.scrollTop = 0;
    if (focus) title.focus();
  };

  return {
    element: card,
    show(details, focus = false) {
      const close = closeButton();

      const kind = make('p', details.kind, 'sl-eyebrow');
      const title = make('h2', details.title);
      title.tabIndex = -1;
      const species = make('p', undefined, 'sl-species');
      const latin = make('i', details.species.latin);
      latin.lang = 'la';
      // The space keeps the two names apart for a screen reader too.
      species.append(make('strong', details.species.name), ' ', latin);

      const note = make('p', details.species.note, 'sl-note');
      const facts = factsOf(details.facts);
      const related = details.related.map(({ label, events }) => groupOf(label, events));

      card.replaceChildren(close, kind, title, species, note, facts, ...related);
      if (details.link) card.append(linkOf(details.link));
      open(title, focus, 'Chosen work');
    },
    showIsland(details, address, focus = false) {
      const title = make('h2', details.name);
      title.tabIndex = -1;
      card.replaceChildren(closeButton(), make('p', 'Island', 'sl-eyebrow'), title);
      if (details.about) card.append(make('p', details.about, 'sl-note'));
      card.append(factsOf(details.facts));
      const { open: named, openTotal } = details;
      if (named.length > 0) {
        const heading =
          named.length < openTotal
            ? `Still open: the newest ${named.length} of ${openTotal.toLocaleString('en')}`
            : `Still open: ${openTotal}`;
        card.append(groupOf(heading, named));
      }
      card.append(...details.links.map(linkOf));

      // Where the page may write to the clipboard, the link is one press away.
      const clipboard = page.defaultView?.navigator.clipboard;
      if (clipboard) {
        const copy = make('button', 'Copy the link to this island', 'sl-button sl-copy');
        copy.type = 'button';
        copy.addEventListener('click', () => {
          const href = new URL(address, page.location.href).href;
          clipboard.writeText(href).then(
            () => {
              copy.textContent = 'Link copied';
            },
            () => {
              copy.textContent = href;
            },
          );
        });
        card.append(copy);
      }
      open(title, focus, 'Chosen island');
    },
    hide() {
      card.hidden = true;
      card.replaceChildren();
    },
  };
}
