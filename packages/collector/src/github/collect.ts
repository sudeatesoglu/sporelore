import {
  byTime,
  GARDEN_VERSION,
  type GardenData,
  type GardenEvent,
  type Island,
} from '@sporelore/core';
import { CollectError } from '../collect-error.ts';
import { type Ask, OutOfRequests } from './client.ts';
import {
  COMMITS,
  ISSUES,
  OWNER,
  type OwnerAnswer,
  type Page,
  PULL_REQUESTS,
  RELEASES,
  type Repository,
  type RepositoryAnswer,
  type User,
} from './queries.ts';
import {
  commitEvent,
  islandOf,
  issueEvent,
  keepKnownRelations,
  pullRequestEvent,
  releaseEvents,
  reviewEvents,
  utc,
} from './translate.ts';

export type Choices = {
  readonly login: string;
  /** Names of repositories. When empty, all of them are used. */
  readonly only: readonly string[];
  readonly without: readonly string[];
  readonly maxIslands: number;
  /** The newest commits, issues, pull requests and releases of a repository, each. */
  readonly maxPerKind: number;
};

type Open = NonNullable<RepositoryAnswer['repository']>;

/** Reads the public work of a GitHub account. `note` receives lines for the log. */
export async function collectFromGitHub(
  ask: Ask,
  choices: Choices,
  now: number,
  note: (line: string) => void,
): Promise<GardenData> {
  const { user, repositories } = await findRepositories(ask, choices.login);
  const chosen = choose(repositories, choices, note);
  const kept = chosen.slice(0, choices.maxIslands);
  if (kept.length < chosen.length) {
    note(`Left out ${chosen.length - kept.length} repositories with the oldest activity.`);
  }

  const islands: Island[] = [];
  let stopped = false;
  for (const [i, repository] of kept.entries()) {
    let island: Island | null;
    try {
      island = await collectIsland(ask, user, repository, choices.maxPerKind);
    } catch (error) {
      // Without a single island, yesterday's garden is better than an empty one.
      if (!(error instanceof OutOfRequests) || islands.length === 0) throw error;
      // The repositories come newest first, so the newest work is in already.
      note(`${error.message} Left out ${kept.length - i} repositories with the oldest activity.`);
      stopped = true;
      break;
    }
    if (!island || island.events.length === 0) continue;
    note(`${island.name}: ${island.events.length} events${island.partial ? ', newest only' : ''}`);
    islands.push(island);
  }

  return {
    version: GARDEN_VERSION,
    collectedAt: utc(now),
    owner: { name: user.name?.trim() || user.login, link: user.url },
    ...(stopped || kept.length < chosen.length ? { partial: true } : {}),
    islands: keepKnownRelations(islands),
  };
}

async function findRepositories(ask: Ask, login: string) {
  const repositories: Repository[] = [];
  let after: string | null = null;
  for (;;) {
    const answer: OwnerAnswer = await ask<OwnerAnswer>(OWNER, { login, after });
    const { user } = answer;
    if (!user) throw new CollectError(`GitHub has no user called ${login}.`);
    repositories.push(...user.repositories.nodes.filter(({ isPrivate }) => !isPrivate));
    const { hasNextPage, endCursor } = user.repositories.pageInfo;
    if (!hasNextPage) return { user, repositories };
    after = endCursor;
  }
}

function choose(
  repositories: readonly Repository[],
  { only, without }: Choices,
  note: (line: string) => void,
): Repository[] {
  const names = new Set(repositories.map(({ name }) => name.toLowerCase()));
  for (const name of [...only, ...without]) {
    if (!names.has(name.toLowerCase())) note(`There is no public repository called ${name}.`);
  }
  const has = (list: readonly string[], { name }: Repository) =>
    list.some((entry) => entry.toLowerCase() === name.toLowerCase());
  return repositories.filter(
    (repository) => (only.length === 0 || has(only, repository)) && !has(without, repository),
  );
}

/** Returns null for a repository that is no longer public. */
async function collectIsland(
  ask: Ask,
  { id, login }: User,
  repository: Repository,
  limit: number,
): Promise<Island | null> {
  let gone = false;
  let partial = false;

  /** Asks for page after page of one list, until it ends or the limit is reached. */
  const all = async <Node>(
    query: string,
    variables: Record<string, unknown>,
    pick: (open: Open) => Page<Node> | undefined,
  ): Promise<Node[]> => {
    const nodes: Node[] = [];
    let after: string | null = null;
    while (!gone) {
      const answer: RepositoryAnswer = await ask<RepositoryAnswer>(query, {
        owner: login,
        name: repository.name,
        after,
        ...variables,
      });
      if (!answer.repository || answer.repository.isPrivate) {
        gone = true;
        break;
      }
      // A repository without a single commit has no history at all.
      const page = pick(answer.repository);
      if (!page) break;
      nodes.push(...page.nodes);
      const { hasNextPage, endCursor } = page.pageInfo;
      if (nodes.length > limit || (nodes.length === limit && hasNextPage)) {
        partial = true;
        return nodes.slice(0, limit);
      }
      if (!hasNextPage) break;
      after = endCursor;
    }
    return nodes;
  };

  const commits = await all(COMMITS, { id }, (open) => open.defaultBranchRef?.target?.history);
  const issues = await all(ISSUES, { login }, (open) => open.issues);
  const pulls = await all(PULL_REQUESTS, { login }, (open) => open.pullRequests);
  const releases = await all(RELEASES, {}, (open) => open.releases);
  if (gone) return null;

  const own = pulls.filter(({ author }) => author?.login.toLowerCase() === login.toLowerCase());
  const events: GardenEvent[] = [
    ...commits.map((commit) => commitEvent(repository, commit)),
    ...issues.map((issue) => issueEvent(repository, issue)),
    ...own.map((pull) => pullRequestEvent(repository, pull)),
    ...pulls.flatMap((pull) => reviewEvents(repository, pull)),
    ...releases.flatMap((release) => releaseEvents(repository, release)),
  ];
  // A fixed order keeps the file the same when nothing has happened.
  events.sort(byTime);
  return islandOf(repository, events, partial);
}
