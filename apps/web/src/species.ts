// The type of the headings and names, served with the page: no request to
// another site tells it who is visiting.
import '@fontsource-variable/fraunces/opsz.css';
import '@fontsource-variable/fraunces/opsz-italic.css';
import { fillSpeciesSheet } from '@sporelore/garden';

const list = document.getElementById('species');
if (!list) throw new Error('The page has no #species element.');
fillSpeciesSheet(list);
