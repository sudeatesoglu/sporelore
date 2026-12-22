import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { GardenDataError, readGardenData } from './read-garden-data.ts';

type Fields = Record<string, unknown>;

const event = (id: string, more: Fields = {}): Fields => ({
  id,
  kind: 'commit',
  title: `Title of ${id}`,
  date: '2026-05-01T09:30:00Z',
  link: 'https://github.com/octocat/hello',
  ...more,
});

const island = (id: string, events: unknown[], more: Fields = {}): Fields => ({
  id,
  name: id,
  date: '2026-04-01T00:00:00Z',
  link: 'https://github.com/octocat/hello',
  events,
  ...more,
});

const garden = (islands: unknown[], more: Fields = {}): Fields => ({
  version: 1,
  collectedAt: '2026-05-02T00:00:00Z',
  owner: { name: 'Octo', link: 'https://github.com/octocat' },
  islands,
  ...more,
});

const read = (data: unknown) => readGardenData(JSON.stringify(data));

/** The message for a garden whose only event has these fields. */
const problemWith = (more: Fields): string => problem(garden([island('tea', [event('a', more)])]));

function problem(data: unknown): string {
  try {
    read(data);
  } catch (error) {
    if (error instanceof GardenDataError) return error.message;
    throw error;
  }
  return 'no problem';
}

describe('readGardenData', () => {
  it('keeps every known field', () => {
    const full = garden(
      [
        island(
          'tea',
          [
            event('issue', { kind: 'issue', labels: ['bug'], progress: { state: 'open' } }),
            event('pull', {
              kind: 'pull-request',
              size: 0,
              progress: { state: 'dropped', on: '2026-05-01T10:00:00Z' },
              solves: ['issue'],
            }),
            event('commit', { belongsTo: 'pull' }),
          ],
          { about: 'Tea', website: 'https://tea.example', language: 'Go', partial: true },
        ),
      ],
      { partial: false },
    );
    expect(read(full)).toEqual(full);
  });

  it('leaves out what it does not know, so nothing unchecked gets through', () => {
    const surprise = { html: '<b>' };
    expect(read(garden([island('tea', [event('a', surprise)], surprise)], surprise))).toEqual(
      garden([island('tea', [event('a')])]),
    );
  });

  it('accepts a garden where nothing has grown', () => {
    expect(read(garden([])).islands).toEqual([]);
    expect(read(garden([island('tea', [])])).islands[0]?.events).toEqual([]);
  });

  it('does not change a title', () => {
    const title = '  <img src=x onerror=alert(1)> & "quotes" 🍄 ';
    const data = read(garden([island('tea', [event('a', { title })])]));
    expect(data.islands[0]?.events[0]?.title).toBe(title);
  });

  it('refuses a file that is not JSON', () => {
    expect(() => readGardenData('<!doctype html>')).toThrow('not valid JSON');
  });

  it.each([null, [], 'text', 1])('refuses %j instead of a garden', (data) => {
    expect(problem(data)).toBe('The garden has to be an object.');
  });
});

describe('version', () => {
  it('asks for an update when the file is newer, whatever else is in it', () => {
    expect(problem({ version: 2, islands: 'something new' })).toBe(
      'The garden data has version 2, but this copy of sporelore only knows version 1. Update sporelore to see this garden.',
    );
  });

  it.each([undefined, 0, '1', null])('asks to collect again for version %j', (version) => {
    expect(problem(garden([], { version }))).toContain('Collect the garden again.');
  });
});

describe('messages', () => {
  it('name the island, the event and the field', () => {
    expect(problemWith({ link: 'http://example.com' })).toBe(
      'Island "tea", event "a": "link" has to be a web address that starts with https://.',
    );
    expect(problemWith({ progress: { state: 'done' } })).toBe(
      'Island "tea", event "a": "progress": "on" has to be a real date like 2026-05-01T09:30:00Z.',
    );
  });

  it('count from 1 when there is no id to name', () => {
    expect(problem(garden([island('tea', [event('a'), event('b', { id: undefined })])]))).toBe(
      'Island "tea", event 2: "id" has to be text.',
    );
    expect(problem(garden([null]))).toBe('Island 1 has to be an object.');
  });
});

describe('links', () => {
  it.each([
    'https://github.com/octocat/hello/issues/1#issuecomment-2',
    'https://my_blog.example:8443/a?b=c@d',
    'https://example.com?q=1',
    'HTTPS://example.com',
  ])('accepts %s', (link) => {
    expect(problemWith({ link })).toBe('no problem');
  });

  it.each([
    'javascript:alert(1)',
    'http://example.com',
    ' https://example.com',
    'https://example.com\n',
    'https://',
    'https:example.com',
    '//example.com',
    'https://github.com@evil.example',
    'https://github.com\\@evil.example',
    'https://example.com/a b',
    'data:text/html,hi',
    7,
    undefined,
  ])('refuses %j', (link) => {
    expect(problemWith({ link })).toContain('"link" has to be');
  });

  it('checks every link in the file', () => {
    const bad = 'javascript:alert(1)';
    expect(problem(garden([], { owner: { name: 'Octo', link: bad } }))).toContain(
      'The owner: "link"',
    );
    expect(problem(garden([island('tea', [], { link: bad })]))).toContain('Island "tea": "link"');
    expect(problem(garden([island('tea', [], { website: bad })]))).toContain('"website"');
  });
});

describe('dates', () => {
  it.each([
    '2026-05-01',
    '2026-05-01T09:30:00',
    '2026-05-01T09:30:00+03:00',
    '2026-05-01T09:30:00.000Z',
    '2026-02-30T00:00:00Z',
    '2026-13-01T00:00:00Z',
    '2026-05-01T24:00:00Z',
    0,
  ])('refuses %j', (date) => {
    expect(problemWith({ date })).toContain('"date" has to be a real date');
  });

  it('knows leap years', () => {
    expect(problemWith({ date: '2028-02-29T23:59:59Z' })).toBe('no problem');
  });
});

describe('other fields', () => {
  it.each<[string, Fields, string]>([
    ['an empty title', { title: ' ' }, '"title" has to be text'],
    ['an unknown kind', { kind: 'tree' }, '"kind" has to be one of: commit, issue,'],
    ['a kind every object has', { kind: 'constructor' }, '"kind" has to be one of'],
    ['a negative size', { size: -1 }, '"size" has to be a whole number'],
    ['half a line', { size: 1.5 }, '"size" has to be a whole number'],
    ['one label without a list', { labels: 'bug' }, '"labels" has to be a list'],
    ['a label that is not text', { labels: [1] }, '"labels" has to be a list of texts'],
    ['an unknown state', { progress: { state: 'lost' } }, '"state" has to be one of'],
    [
      'an open event that ended',
      { progress: { state: 'open', on: '2026-05-01T09:30:00Z' } },
      'is open, so it cannot have an "on" date',
    ],
  ])('refuses %s', (_, more, message) => {
    expect(problemWith(more)).toContain(message);
  });

  it('refuses a partial that is not true or false', () => {
    expect(problem(garden([], { partial: 'yes' }))).toContain('"partial" has to be true or false');
  });

  it('refuses islands that are not a list', () => {
    expect(problem({ ...garden([]), islands: {} })).toContain('"islands" has to be a list');
  });
});

describe('ids', () => {
  it('are used once in the whole garden', () => {
    expect(problem(garden([island('tea', []), island('tea', [])]))).toBe(
      'Island "tea" is in the garden twice.',
    );
    expect(problem(garden([island('tea', [event('a')]), island('cup', [event('a')])]))).toBe(
      'Island "cup", event "a" is in the garden twice.',
    );
  });
});

describe('relations', () => {
  it('can solve something on another island', () => {
    const data = garden([
      island('tea', [event('pull', { solves: ['issue'] })]),
      island('cup', [event('issue')]),
    ]);
    expect(problem(data)).toBe('no problem');
  });

  it('have to lead somewhere', () => {
    expect(problemWith({ solves: ['gone'] })).toContain('"gone", which is not in the garden');
    expect(problemWith({ belongsTo: 'gone' })).toContain('"gone", which is not on the same island');
  });

  it('keep parts on the island of the whole', () => {
    const data = garden([
      island('tea', [event('commit', { belongsTo: 'pull' })]),
      island('cup', [event('pull')]),
    ]);
    expect(problem(data)).toContain('which is not on the same island');
  });

  it('never form a circle', () => {
    expect(problemWith({ solves: ['a'] })).toContain('names the event itself');
    expect(problemWith({ belongsTo: 'a' })).toContain('belongs to another event itself');
    const circle = [event('a', { belongsTo: 'b' }), event('b', { belongsTo: 'a' })];
    expect(problem(garden([island('tea', circle)]))).toContain('belongs to another event itself');
  });
});

describe('the examples people copy', () => {
  const file = (path: string) => readFileSync(new URL(`../../../${path}`, import.meta.url), 'utf8');

  it('the garden of the development page', () => {
    expect(readGardenData(file('apps/web/public/garden.json')).islands).toHaveLength(1);
  });

  it('the one in the documentation', () => {
    const example = /```json\n([\s\S]*?)```/.exec(file('docs/garden-data.md'))?.[1];
    expect(readGardenData(example ?? '').islands).toHaveLength(1);
  });
});
