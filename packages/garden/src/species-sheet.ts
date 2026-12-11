import { SPECIES } from '@sporelore/core';
import { LOOKS, type LookId } from './scene/mushrooms/looks.ts';
import { drawPortraits } from './scene/portraits.ts';

const WIDTH = 720;
const HEIGHT = 360;

/**
 * Fills a list with a picture and the names of every species. It is made for
 * looking at new mushrooms side by side: each has to be recognisable.
 */
export function fillSpeciesSheet(list: HTMLElement): void {
  const page = list.ownerDocument;
  const entries: { id: LookId; name: string; latin?: string; text: string }[] = [
    ...SPECIES.map(({ id, name, latin, kind, note }) => ({
      id,
      name,
      latin,
      text: `${sentence(kind)}. ${note}`,
    })),
    { id: 'button', name: 'Button', text: 'Any issue or pull request that is still open.' },
  ];
  const drawn = entries.filter(({ id }) => LOOKS[id]);
  const pictures = drawPortraits(
    drawn.map(({ id }) => id),
    page,
    { width: WIDTH, height: HEIGHT },
  );
  for (const { id, name, latin, text } of drawn) {
    const item = page.createElement('li');
    const title = page.createElement('h2');
    title.textContent = name;
    const about = page.createElement('p');
    if (latin) {
      const scientific = page.createElement('i');
      scientific.lang = 'la';
      scientific.textContent = latin;
      about.append(scientific, page.createElement('br'));
    }
    about.append(text);
    const picture = pictures.get(id);
    if (picture) item.append(picture);
    item.append(title, about);
    list.append(item);
  }
}

const sentence = (kind: string): string =>
  kind.charAt(0).toUpperCase() + kind.slice(1).replace('-', ' ');
