import type { Details } from './describe.ts';

export type Card = {
  readonly element: HTMLElement;
  /** Shows these details, and moves the focus into the card if asked. */
  show(details: Details, focus?: boolean): void;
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

  return {
    element: card,
    show(details, focus = false) {
      const close = make('button', '×', 'sl-button sl-close');
      close.type = 'button';
      close.setAttribute('aria-label', 'Close');
      close.addEventListener('click', () => choose(undefined));

      const kind = make('p', details.kind, 'sl-eyebrow');
      const title = make('h2', details.title);
      title.tabIndex = -1;
      const species = make('p', undefined, 'sl-species');
      const latin = make('i', details.species.latin);
      latin.lang = 'la';
      // The space keeps the two names apart for a screen reader too.
      species.append(make('strong', details.species.name), ' ', latin);

      const note = make('p', details.species.note, 'sl-note');
      const facts = make('dl', undefined, 'sl-facts');
      for (const { label, value } of details.facts)
        facts.append(make('dt', label), make('dd', value));

      const related = details.related.map(({ label, events }) => {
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
      });

      card.replaceChildren(close, kind, title, species, note, facts, ...related);
      if (details.link) {
        const link = make('a', `${details.link.text} ↗`, 'sl-open');
        link.href = details.link.href;
        link.target = '_blank';
        // The opened page cannot reach back into this one.
        link.rel = 'noopener noreferrer';
        card.append(link);
      }
      card.hidden = false;
      card.scrollTop = 0;
      if (focus) title.focus();
    },
    hide() {
      card.hidden = true;
      card.replaceChildren();
    },
  };
}
