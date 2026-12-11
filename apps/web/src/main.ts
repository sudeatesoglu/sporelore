// The type of the headings and names, served with the page: no request to
// another site tells it who is visiting.
import '@fontsource-variable/fraunces/opsz.css';
import '@fontsource-variable/fraunces/opsz-italic.css';
import { mountGarden } from '@sporelore/garden';

const host = document.getElementById('garden');
if (!host) throw new Error('The page has no #garden element.');

try {
  // The file changes every day under the same name. "no-cache" asks the server
  // whether the browser's copy is still the latest before using it.
  const answer = await fetch('./garden.json', { cache: 'no-cache' });
  if (!answer.ok) throw new Error(`garden.json answered with ${answer.status}`);
  mountGarden(host, await answer.text());
} catch (error) {
  console.error(error);
  host.textContent = 'The garden could not be loaded. Please try again later.';
}
