import { type GardenEvent, type Island, isSafeLink, type Progress } from '@sporelore/core';
import type { Commit, Issue, PullRequest, Ref, Release, Repository } from './queries.ts';

/**
 * Turns GitHub's words into the shared format (ADR-0002). Nothing after this
 * file knows that GitHub exists.
 */

/**
 * Ids use the number GitHub gave the repository when it was made, not its name.
 * A renamed repository keeps its number, so its mushrooms stay where they are.
 */
const idOf = (repository: number, thing: string, key: string | number): string =>
  `github:${repository}:${thing}:${key}`;

const issueId = ({ number, repository }: Ref): string =>
  idOf(repository.databaseId, 'issue', number);
const pullId = ({ number, repository }: Ref): string => idOf(repository.databaseId, 'pull', number);

export function islandOf(
  repository: Repository,
  events: readonly GardenEvent[],
  partial: boolean,
): Island {
  const about = repository.description?.trim();
  const website = websiteOf(repository.homepageUrl);
  const language = repository.primaryLanguage?.name.trim();
  return {
    id: `github:${repository.databaseId}`,
    name: repository.name,
    date: utc(repository.createdAt),
    link: repository.url,
    ...(about ? { about } : {}),
    ...(website ? { website } : {}),
    ...(language ? { language } : {}),
    ...(partial ? { partial } : {}),
    events,
  };
}

export function commitEvent(repository: Repository, commit: Commit): GardenEvent {
  const pull = commit.associatedPullRequests?.nodes[0];
  return {
    id: idOf(repository.databaseId, 'commit', commit.oid),
    kind: 'commit',
    title: commit.messageHeadline.trim() || 'A commit without a message',
    date: utc(commit.authoredDate),
    link: commit.url,
    ...(pull ? { belongsTo: pullId(pull) } : {}),
  };
}

export function issueEvent({ databaseId }: Repository, issue: Issue): GardenEvent {
  const dropped = issue.stateReason === 'NOT_PLANNED' || issue.stateReason === 'DUPLICATE';
  return {
    id: issueId({ number: issue.number, repository: { databaseId } }),
    kind: 'issue',
    title: issue.title,
    date: utc(issue.createdAt),
    link: issue.url,
    ...labelsOf(issue),
    progress: progressOf(issue.closedAt, dropped),
  };
}

export function pullRequestEvent({ databaseId }: Repository, pull: PullRequest): GardenEvent {
  const solves = [...new Set(pull.closingIssuesReferences?.nodes.map(issueId))];
  return {
    id: pullId({ number: pull.number, repository: { databaseId } }),
    kind: 'pull-request',
    title: pull.title,
    date: utc(pull.createdAt),
    link: pull.url,
    ...labelsOf(pull),
    size: pull.additions + pull.deletions,
    progress: progressOf(pull.closedAt, !pull.merged),
    ...(solves.length > 0 ? { solves } : {}),
  };
}

/** A review that was not sent yet is only visible to its author, so it is left out. */
export function reviewEvents({ databaseId }: Repository, pull: PullRequest): GardenEvent[] {
  return (pull.reviews?.nodes ?? []).flatMap((review) =>
    review.submittedAt === null
      ? []
      : {
          id: idOf(databaseId, 'review', review.fullDatabaseId),
          kind: 'review' as const,
          title: pull.title,
          date: utc(review.submittedAt),
          link: review.url,
          belongsTo: pullId({ number: pull.number, repository: { databaseId } }),
        },
  );
}

/** Drafts are not public yet, so they are left out. */
export function releaseEvents({ databaseId }: Repository, release: Release): GardenEvent[] {
  if (release.isDraft || release.publishedAt === null) return [];
  return [
    {
      id: idOf(databaseId, 'release', release.databaseId),
      kind: 'release',
      title: release.name?.trim() || release.tagName,
      date: utc(release.publishedAt),
      link: release.url,
    },
  ];
}

/**
 * Removes relations to events that are not in the garden. A pull request can
 * solve an issue that somebody else opened, or one in a repository left out.
 */
export function keepKnownRelations(islands: readonly Island[]): Island[] {
  const known = new Set(islands.flatMap(({ events }) => events.map(({ id }) => id)));
  return islands.map((island) => {
    const here = new Set(island.events.map(({ id }) => id));
    return {
      ...island,
      events: island.events.map(({ solves, belongsTo, ...event }) => {
        const solved = solves?.filter((id) => known.has(id)) ?? [];
        return {
          ...event,
          ...(solved.length > 0 ? { solves: solved } : {}),
          ...(belongsTo !== undefined && here.has(belongsTo) ? { belongsTo } : {}),
        };
      }),
    };
  });
}

/** The format has no fractions of a second. */
export const utc = (date: string | number): string =>
  `${new Date(date).toISOString().slice(0, 19)}Z`;

function progressOf(closedAt: string | null, dropped: boolean): Progress {
  if (closedAt === null) return { state: 'open' };
  return { state: dropped ? 'dropped' : 'done', on: utc(closedAt) };
}

function labelsOf({ labels }: { labels: Issue['labels'] }): { labels?: string[] } {
  const names = labels?.nodes.map(({ name }) => name) ?? [];
  return names.length > 0 ? { labels: names } : {};
}

/** People type this field by hand, so it can be anything. Only a safe link is kept. */
function websiteOf(typed: string | null): string | undefined {
  if (!typed || !URL.canParse(typed)) return undefined;
  const { href } = new URL(typed);
  return isSafeLink(href) ? href : undefined;
}
