import { type GardenData, type GardenEvent, randomFrom } from '@sporelore/core';

const KINDS = ['commit', 'commit', 'commit', 'commit', 'pull-request', 'issue', 'review'] as const;
const LABELS = ['bug', 'docs', 'feature', 'test', 'refactor'];
const DAY = 86_400_000;
/** A date as the garden file writes it, without milliseconds. */
const dayOf = (time: number) => new Date(time).toISOString().replace('.000', '');

/**
 * A made-up garden of any size, the same every time: big enough to show what a
 * busy account costs to draw. Most work is commits, as on most accounts.
 */
export function sampleGarden(events: number, islands = 24): GardenData {
  const random = randomFrom(`sample ${events} ${islands}`);
  const start = Date.UTC(2020, 0, 1);
  const lists: GardenEvent[][] = Array.from({ length: islands }, () => []);
  for (let i = 0; i < events; i++) {
    // A few islands get most of the work.
    const at = Math.floor(islands * random() ** 2);
    const kind =
      i % 97 === 0 ? 'release' : (KINDS[Math.floor(random() * KINDS.length)] ?? 'commit');
    const date = dayOf(start + Math.floor(random() * 1800) * DAY);
    lists[at]?.push({
      id: `sample-${i}`,
      kind,
      title: `${kind} ${i}`,
      date,
      link: `https://github.com/sample/repo-${at}`,
      ...(random() < 0.3 ? { labels: [LABELS[i % LABELS.length] ?? 'bug'] } : {}),
      ...(kind === 'issue' || kind === 'pull-request'
        ? { progress: random() < 0.1 ? { state: 'open' } : { state: 'done', on: date } }
        : {}),
    });
  }
  return {
    version: 1,
    collectedAt: dayOf(start + 1900 * DAY),
    owner: { name: 'Sample', link: 'https://github.com/sample' },
    islands: lists.map((list, at) => ({
      id: `repo-${at}`,
      name: `repo-${at}`,
      date: dayOf(start + at * 30 * DAY),
      link: `https://github.com/sample/repo-${at}`,
      events: list.sort((a, b) => a.date.localeCompare(b.date)),
    })),
  };
}
