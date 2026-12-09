import { mountGarden } from '@sporelore/garden';

const host = document.getElementById('garden');
if (!host) throw new Error('The page has no #garden element.');
mountGarden(host);
