import { type GardenData, readGardenData } from '@sporelore/core';
import { describe, expect, it } from 'vitest';
import { connect, OutOfRequests, RESERVE } from './client.ts';
import { type Choices, collectFromGitHub } from './collect.ts';
import { type FakeRepository, fakeGitHub } from './fake-github.ts';

const here = (number: number, databaseId = 1) => ({ number, repository: { databaseId } });

async function collect(
  repositories: readonly FakeRepository[],
  choices: Partial<Choices> = {},
  userName?: string | null,
  budget?: number,
) {
  const { world, requests } = fakeGitHub(repositories, userName, budget);
  const notes: string[] = [];
  const all = {
    login: 'octocat',
    only: [],
    without: [],
    maxIslands: 30,
    maxPerKind: 100,
    ...choices,
  };
  const data = await collectFromGitHub(connect('token', world), all, world.now(), (line) =>
    notes.push(line),
  );
  // Whatever GitHub says, the result has to be a garden that the page can read.
  expect(readGardenData(JSON.stringify(data))).toEqual(data);
  return { data, notes, requests, text: JSON.stringify(data) + notes.join() };
}

const names = ({ islands }: GardenData) => islands.map(({ name }) => name);
const events = ({ islands }: GardenData) => islands.flatMap((island) => island.events);

describe('collectFromGitHub', () => {
  it('turns each kind of work into an event', async () => {
    const { data } = await collect([
      {
        name: 'tea',
        description: ' Tells when the tea is ready ',
        homepageUrl: 'https://tea.example',
        primaryLanguage: { name: 'TypeScript' },
        commits: [
          {
            oid: 'abc',
            messageHeadline: 'fix: ring once',
            authoredDate: '2026-05-03T00:00:00Z',
            associatedPullRequests: { nodes: [here(2)] },
          },
        ],
        issues: [
          {
            number: 1,
            title: 'It rings twice',
            closedAt: '2026-05-04T00:00:00Z',
            stateReason: 'COMPLETED',
            labels: { nodes: [{ name: 'bug' }] },
          },
        ],
        pulls: [
          {
            number: 2,
            title: 'Ring once',
            createdAt: '2026-05-02T00:00:00Z',
            closedAt: '2026-05-04T00:00:00Z',
            merged: true,
            additions: 10,
            deletions: 4,
            closingIssuesReferences: { nodes: [here(1)] },
            reviews: {
              nodes: [
                {
                  fullDatabaseId: '77',
                  url: 'https://github.com/octocat/tea/pull/2#r77',
                  submittedAt: '2026-05-03T12:00:00Z',
                },
              ],
            },
          },
        ],
        releases: [{ databaseId: 5, tagName: 'v1', publishedAt: '2026-05-05T00:00:00Z' }],
      },
    ]);
    const tea = 'https://github.com/octocat/tea';
    expect(data).toEqual({
      version: 1,
      collectedAt: '2026-06-01T03:00:00Z',
      owner: { name: 'Octo', link: 'https://github.com/octocat' },
      islands: [
        {
          id: 'github:1',
          name: 'tea',
          date: '2026-05-01T09:30:00Z',
          link: tea,
          about: 'Tells when the tea is ready',
          website: 'https://tea.example/',
          language: 'TypeScript',
          events: [
            {
              id: 'github:1:issue:1',
              kind: 'issue',
              title: 'It rings twice',
              date: '2026-05-01T09:30:00Z',
              link: `${tea}/issues/1`,
              labels: ['bug'],
              progress: { state: 'done', on: '2026-05-04T00:00:00Z' },
            },
            {
              id: 'github:1:pull:2',
              kind: 'pull-request',
              title: 'Ring once',
              date: '2026-05-02T00:00:00Z',
              link: `${tea}/pull/101`,
              size: 14,
              progress: { state: 'done', on: '2026-05-04T00:00:00Z' },
              solves: ['github:1:issue:1'],
            },
            {
              id: 'github:1:commit:abc',
              kind: 'commit',
              title: 'fix: ring once',
              date: '2026-05-03T00:00:00Z',
              link: `${tea}/commit/c0`,
              belongsTo: 'github:1:pull:2',
            },
            {
              id: 'github:1:review:77',
              kind: 'review',
              title: 'Ring once',
              date: '2026-05-03T12:00:00Z',
              link: `${tea}/pull/2#r77`,
              belongsTo: 'github:1:pull:2',
            },
            {
              id: 'github:1:release:5',
              kind: 'release',
              title: 'v1',
              date: '2026-05-05T00:00:00Z',
              link: `${tea}/releases/tag/v0`,
            },
          ],
        },
      ],
    });
  });

  it('works for an account with nothing in it', async () => {
    expect((await collect([])).data.islands).toEqual([]);
    expect((await collect([{ name: 'new', commits: 'empty' }])).data.islands).toEqual([]);
  });

  it('uses the username when there is no name', async () => {
    expect((await collect([], {}, null)).data.owner.name).toBe('octocat');
    expect((await collect([], {}, ' ')).data.owner.name).toBe('octocat');
  });

  it('says when the user does not exist', async () => {
    await expect(collect([], { login: 'nobody' })).rejects.toThrow('no user called nobody');
  });
});

describe('what stays private', () => {
  const content = { commits: [{ messageHeadline: 'secret plan' }] };

  it('a private repository, even if GitHub sends one', async () => {
    const { data, text, requests } = await collect([
      { name: 'hidden', isPrivate: true, ...content },
      { name: 'tea', commits: [{}] },
    ]);
    expect(names(data)).toEqual(['tea']);
    expect(text).not.toMatch(/hidden|secret/);
    expect(requests.filter(({ variables }) => variables['name'] === 'hidden')).toEqual([]);
  });

  it('asks GitHub for public repositories only', async () => {
    const { requests } = await collect([]);
    expect(requests[0]?.query).toContain('privacy: PUBLIC');
  });

  it('a repository that closes or disappears during the run', async () => {
    const { data, text } = await collect([
      { name: 'hidden', closesMeanwhile: true, ...content },
      { name: 'removed', deletedMeanwhile: true, ...content },
      { name: 'tea', commits: [{}] },
    ]);
    expect(names(data)).toEqual(['tea']);
    expect(text).not.toMatch(/hidden|removed|secret/);
  });

  it('a relation to something outside the garden', async () => {
    const { data, text } = await collect([
      {
        name: 'tea',
        commits: [{ associatedPullRequests: { nodes: [here(9, 4242)] } }],
        pulls: [{ closingIssuesReferences: { nodes: [here(8, 4242)] } }],
      },
    ]);
    expect(events(data)).toHaveLength(2);
    expect(text).not.toContain('4242');
  });

  it('drafts of releases and reviews', async () => {
    const draft = { fullDatabaseId: '1', url: 'https://github.com/x', submittedAt: null };
    const { data } = await collect([
      {
        name: 'tea',
        releases: [{ isDraft: true, name: 'secret' }, { publishedAt: null }],
        pulls: [{ author: { login: 'friend' }, reviews: { nodes: [draft] } }],
      },
    ]);
    expect(data.islands).toEqual([]);
  });
});

describe('whose work it is', () => {
  it("leaves out other people's pull requests but keeps the review", async () => {
    const review = {
      fullDatabaseId: '1',
      url: 'https://github.com/octocat/tea/pull/101#r1',
      submittedAt: '2026-05-01T09:30:00Z',
    };
    const { data } = await collect([
      {
        name: 'tea',
        pulls: [{ author: { login: 'friend' }, reviews: { nodes: [review] } }, { author: null }],
      },
    ]);
    expect(events(data).map(({ kind }) => kind)).toEqual(['review']);
    expect(events(data)[0]).not.toHaveProperty('belongsTo');
  });

  it('asks only for the issues and commits of the owner', async () => {
    const { requests } = await collect([{ name: 'tea' }]);
    const asked = (word: string) => requests.find(({ query }) => query.includes(word));
    expect(asked('author: { id: $id }')?.variables['id']).toBe('U_1');
    expect(asked('createdBy: $login')?.variables['login']).toBe('octocat');
  });
});

describe('progress', () => {
  const closedAt = '2026-05-04T00:00:00Z';
  it.each([
    ['open', {}, { state: 'open' }],
    ['open again', { stateReason: 'REOPENED' }, { state: 'open' }],
    ['solved', { closedAt, stateReason: 'COMPLETED' }, { state: 'done', on: closedAt }],
    ['closed long ago', { closedAt, stateReason: null }, { state: 'done', on: closedAt }],
    ['not planned', { closedAt, stateReason: 'NOT_PLANNED' }, { state: 'dropped', on: closedAt }],
    ['a duplicate', { closedAt, stateReason: 'DUPLICATE' }, { state: 'dropped', on: closedAt }],
  ])('of an issue that is %s', async (_, issue, progress) => {
    const { data } = await collect([{ name: 'tea', issues: [issue] }]);
    expect(events(data)[0]?.progress).toEqual(progress);
  });

  it('of a pull request closed without merging', async () => {
    const { data } = await collect([{ name: 'tea', pulls: [{ closedAt, merged: false }] }]);
    expect(events(data)[0]?.progress).toEqual({ state: 'dropped', on: closedAt });
  });
});

describe('limits', () => {
  const five = { name: 'tea', commits: [{}, {}, {}, {}, {}] };

  it('reads every page', async () => {
    const { data } = await collect([five]);
    expect(events(data)).toHaveLength(5);
    expect(data.islands[0]).not.toHaveProperty('partial');
  });

  it.each([1, 2, 3, 4])('says so when only %i of 5 are kept', async (maxPerKind) => {
    const { data } = await collect([five], { maxPerKind });
    expect(events(data)).toHaveLength(maxPerKind);
    expect(data.islands[0]?.partial).toBe(true);
  });

  it('is complete when the limit is exactly enough', async () => {
    const { data } = await collect([five], { maxPerKind: 5 });
    expect(data.islands[0]).not.toHaveProperty('partial');
  });

  it('says so when islands are left out', async () => {
    const three = ['a', 'b', 'c'].map((name) => ({ name, commits: [{}] }));
    const { data, notes } = await collect(three, { maxIslands: 2 });
    expect(names(data)).toEqual(['a', 'b']);
    expect(data.partial).toBe(true);
    expect(notes[0]).toContain('Left out 1');
    expect((await collect(three)).data).not.toHaveProperty('partial');
  });
});

describe('the hourly limit', () => {
  // The fake lists two repositories per page, and each island takes four
  // questions: commits, issues, pull requests and releases.
  const three = ['a', 'b', 'c'].map((name) => ({ name, commits: [{}] }));
  const listing = 2;
  const island = 4;

  it('keeps the islands collected before it runs out', async () => {
    const { data, notes, requests } = await collect(
      three,
      {},
      undefined,
      RESERVE + listing + island,
    );
    expect(names(data)).toEqual(['a']);
    expect(data.partial).toBe(true);
    expect(notes.at(-1)).toBe(
      "GitHub's request limit is used up until 03:30 UTC. Left out 2 repositories with the oldest activity.",
    );
    // It stops while some points are still left, instead of running into a refusal.
    expect(requests.length).toBeLessThanOrEqual(RESERVE + listing + island + 1);
  });

  it('keeps the newest repositories, which come first', async () => {
    const { data } = await collect(three, {}, undefined, RESERVE + listing + 2 * island);
    expect(names(data)).toEqual(['a', 'b']);
  });

  it('is not partial when the points are just enough', async () => {
    const { data } = await collect(three, {}, undefined, RESERVE + listing + 3 * island);
    expect(names(data)).toEqual(['a', 'b', 'c']);
    expect(data).not.toHaveProperty('partial');
  });

  it('writes nothing when not a single island could be collected', async () => {
    const run = collect(three, {}, undefined, RESERVE + listing);
    await expect(run).rejects.toBeInstanceOf(OutOfRequests);
    await expect(run).rejects.toThrow('used up until 03:30 UTC');
  });
});

describe('choosing repositories', () => {
  const three = ['Tea', 'cup', 'pot'].map((name) => ({ name, commits: [{}] }));

  it('can use only some, whatever the capitals', async () => {
    expect(names((await collect(three, { only: ['tea', 'POT'] })).data)).toEqual(['Tea', 'pot']);
  });

  it('can leave some out, without marking the garden as partial', async () => {
    const { data } = await collect(three, { without: ['cup'] });
    expect(names(data)).toEqual(['Tea', 'pot']);
    expect(data).not.toHaveProperty('partial');
  });

  it('points out a name that does not exist', async () => {
    const { notes } = await collect(three, { without: ['cupp'] });
    expect(notes[0]).toBe('There is no public repository called cupp.');
  });
});

describe('what people type', () => {
  it.each([null, '', 'tea.example', 'http://tea.example', 'javascript:alert(1)'])(
    'drops the website %j',
    async (homepageUrl) => {
      const { data } = await collect([{ name: 'tea', homepageUrl, commits: [{}] }]);
      expect(data.islands[0]).not.toHaveProperty('website');
    },
  );

  it('writes other alphabets in a web address in their encoded form', async () => {
    const { data } = await collect([
      { name: 'tea', homepageUrl: 'https://çay.example', commits: [{}] },
    ]);
    expect(data.islands[0]?.website).toBe('https://xn--ay-3ia.example/');
  });

  it('gives a commit without a message a title', async () => {
    const { data } = await collect([{ name: 'tea', commits: [{ messageHeadline: '' }] }]);
    expect(events(data)[0]?.title).toBe('A commit without a message');
  });
});
