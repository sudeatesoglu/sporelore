import { fillSpeciesSheet } from '@sporelore/garden';

const list = document.getElementById('species');
if (!list) throw new Error('The page has no #species element.');
fillSpeciesSheet(list);
