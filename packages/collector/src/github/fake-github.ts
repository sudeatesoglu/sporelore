import type { World } from './client.ts';
import type { Commit, Issue, Page, PullRequest, Release, Repository } from './queries.ts';

/** A small GitHub for tests. It answers the collector's questions from memory. */

export type FakeRepository = Partial<Repository> & {
  readonly name: string;
  readonly commits?: readonly Partial<Commit>[] | 'empty';
  readonly issues?: readonly Partial<Issue>[];
  readonly pulls?: readonly Partial<PullRequest>[];
  readonly releases?: readonly Partial<Release>[];
  /** Public in the list, but private when its content is asked for. */
  readonly closesMeanwhile?: boolean;
  /** Public in the list, but deleted when its content is asked for. */
  readonly deletedMeanwhile?: boolean;
};

type Request = { readonly query: string; readonly variables: Record<string, unknown> };

const DAY = '2026-05-01T09:30:00Z';

/** Two entries per page, so that a handful of events already needs paging. */
function page<Node>(nodes: readonly Node[], after: unknown): Page<Node> {
  const start = Number(after ?? 0);
  const end = start + 2;
  return {
    nodes: nodes.slice(start, end),
    pageInfo: { hasNextPage: end < nodes.length, endCursor: String(end) },
  };
}

/**
 * `budget` is how many questions the hourly limit allows, one point each. Like
 * GitHub, the fake says what is left with every answer, and refuses when
 * nothing is.
 */
export function fakeGitHub(
  repositories: readonly FakeRepository[],
  userName: string | null = 'Octo',
  budget = 5000,
) {
  const requests: Request[] = [];
  const full = repositories.map((repository, i) => ({
    databaseId: i + 1,
    url: `https://github.com/octocat/${repository.name}`,
    description: null,
    homepageUrl: null,
    primaryLanguage: null,
    createdAt: DAY,
    isPrivate: false,
    ...repository,
  }));

  const answer = ({ query, variables }: Request): unknown => {
    const { after } = variables;
    if (query.includes('user(login')) {
      if (variables['login'] !== 'octocat') return { user: null };
      const user = {
        id: 'U_1',
        login: 'octocat',
        name: userName,
        url: 'https://github.com/octocat',
      };
      return { user: { ...user, repositories: page(full, after) } };
    }
    const repository = full.find(({ name }) => name === variables['name']);
    if (!repository || repository.deletedMeanwhile) return { repository: null };
    const { url, databaseId } = repository;
    const isPrivate = repository.isPrivate || repository.closesMeanwhile === true;
    if (query.includes('history(')) {
      if (repository.commits === 'empty')
        return { repository: { isPrivate, defaultBranchRef: null } };
      const commits = (repository.commits ?? []).map((commit, i) => ({
        oid: `c${i}`,
        messageHeadline: `Commit ${i}`,
        authoredDate: DAY,
        url: `${url}/commit/c${i}`,
        associatedPullRequests: { nodes: [] },
        ...commit,
      }));
      return {
        repository: { isPrivate, defaultBranchRef: { target: { history: page(commits, after) } } },
      };
    }
    if (query.includes('issues(')) {
      const issues = (repository.issues ?? []).map((issue, i) => ({
        number: i + 1,
        title: `Issue ${i + 1}`,
        url: `${url}/issues/${i + 1}`,
        createdAt: DAY,
        closedAt: null,
        stateReason: null,
        labels: { nodes: [] },
        ...issue,
      }));
      return { repository: { isPrivate, issues: page(issues, after) } };
    }
    if (query.includes('pullRequests(first: 50')) {
      const pulls = (repository.pulls ?? []).map((pull, i) => ({
        number: i + 101,
        title: `Pull ${i + 101}`,
        url: `${url}/pull/${i + 101}`,
        createdAt: DAY,
        closedAt: null,
        merged: false,
        additions: 1,
        deletions: 1,
        author: { login: 'octocat' },
        labels: { nodes: [] },
        closingIssuesReferences: { nodes: [] },
        reviews: { nodes: [] },
        ...pull,
      }));
      return { repository: { isPrivate, pullRequests: page(pulls, after) } };
    }
    const releases = (repository.releases ?? []).map((release, i) => ({
      databaseId: databaseId * 100 + i,
      name: null,
      tagName: `v${i}`,
      url: `${url}/releases/tag/v${i}`,
      publishedAt: DAY,
      isDraft: false,
      ...release,
    }));
    return { repository: { isPrivate, releases: page(releases, after) } };
  };

  const now = Date.parse('2026-06-01T03:00:00.123Z');
  const world: World = {
    fetch: async (_, init) => {
      const request = JSON.parse(String(init?.body)) as Request;
      requests.push(request);
      const headers = {
        'x-ratelimit-remaining': String(Math.max(0, budget - requests.length)),
        'x-ratelimit-reset': String(Math.floor(now / 1000) + 1800),
      };
      if (requests.length > budget) {
        return Response.json({ message: 'API rate limit exceeded' }, { status: 403, headers });
      }
      return Response.json({ data: answer(request) }, { headers });
    },
    wait: async () => {},
    now: () => now,
  };
  return { world, requests };
}
