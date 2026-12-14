/**
 * Writes a made-up garden with this much work, the same every time, to try how
 * the page copes with a busy account:
 *
 *   pnpm sample 6000
 *   VITE_GARDEN=sample.local.json pnpm dev
 */
import { writeFileSync } from 'node:fs';
import { sampleGarden } from '../packages/garden/src/budget/sample-garden.ts';

const events = Number(process.argv[2] ?? 6000);
if (!Number.isInteger(events) || events < 1) {
  console.error('Give the number of events, for example: pnpm sample 6000');
  process.exit(1);
}
const file = new URL('../apps/web/public/sample.local.json', import.meta.url);
writeFileSync(file, JSON.stringify(sampleGarden(events)));
process.stdout.write(`Wrote ${events} events to apps/web/public/sample.local.json\n`);
