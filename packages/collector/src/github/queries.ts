/** The questions asked to GitHub, and the shape of the answers. */

const PAGE = 'pageInfo { hasNextPage endCursor }';
const NEWEST_FIRST = 'orderBy: { field: CREATED_AT, direction: DESC }';

export type Page<Node> = {
  readonly nodes: readonly Node[];
  readonly pageInfo: { readonly hasNextPage: boolean; readonly endCursor: string | null };
};

/** A numbered issue or pull request. The number is only unique within its repository. */
export type Ref = {
  readonly number: number;
  readonly repository: { readonly databaseId: number };
};

export type Repository = {
  readonly databaseId: number;
  readonly name: string;
  readonly url: string;
  readonly description: string | null;
  readonly homepageUrl: string | null;
  readonly primaryLanguage: { readonly name: string } | null;
  readonly createdAt: string;
  readonly isPrivate: boolean;
};

export type User = {
  readonly id: string;
  readonly login: string;
  readonly name: string | null;
  readonly url: string;
};

// Private repositories are left out here and checked again in collect.ts.
export const OWNER = `query ($login: String!, $after: String) {
  user(login: $login) {
    id login name url
    repositories(
      first: 100, after: $after, ownerAffiliations: OWNER, privacy: PUBLIC, isFork: false,
      orderBy: { field: PUSHED_AT, direction: DESC }
    ) {
      ${PAGE}
      nodes {
        databaseId name url description homepageUrl primaryLanguage { name } createdAt isPrivate
      }
    }
  }
}`;
export type OwnerAnswer = {
  readonly user: (User & { readonly repositories: Page<Repository> }) | null;
};

/**
 * Every list below belongs to one repository and is asked page by page. The
 * answer repeats "isPrivate", because a repository can be closed to the public
 * while the collector is running.
 */
const ofRepository = (variables: string, list: string) => `query (
  $owner: String!, $name: String!, $after: String${variables}
) {
  repository(owner: $owner, name: $name) { isPrivate ${list} }
}`;

export type Commit = {
  readonly oid: string;
  readonly messageHeadline: string;
  readonly authoredDate: string;
  readonly url: string;
  readonly associatedPullRequests: { readonly nodes: readonly Ref[] } | null;
};
// The same rule as GitHub's own contribution graph: the owner's commits are
// those whose email address is linked to the account.
export const COMMITS = ofRepository(
  ', $id: ID!',
  `defaultBranchRef { target { ... on Commit {
    history(first: 100, after: $after, author: { id: $id }) {
      ${PAGE}
      nodes {
        oid messageHeadline authoredDate url
        associatedPullRequests(first: 1) { nodes { number repository { databaseId } } }
      }
    }
  } } }`,
);

export type Issue = {
  readonly number: number;
  readonly title: string;
  readonly url: string;
  readonly createdAt: string;
  readonly closedAt: string | null;
  readonly stateReason: string | null;
  readonly labels: { readonly nodes: readonly { readonly name: string }[] } | null;
};
export const ISSUES = ofRepository(
  ', $login: String!',
  `issues(first: 100, after: $after, ${NEWEST_FIRST}, filterBy: { createdBy: $login }) {
    ${PAGE}
    nodes {
      number title url createdAt closedAt stateReason
      labels(first: 10) { nodes { name } }
    }
  }`,
);

export type Review = {
  readonly fullDatabaseId: string;
  readonly url: string;
  readonly submittedAt: string | null;
};
export type PullRequest = {
  readonly number: number;
  readonly title: string;
  readonly url: string;
  readonly createdAt: string;
  readonly closedAt: string | null;
  readonly merged: boolean;
  readonly additions: number;
  readonly deletions: number;
  readonly author: { readonly login: string } | null;
  readonly labels: Issue['labels'];
  readonly closingIssuesReferences: { readonly nodes: readonly Ref[] } | null;
  readonly reviews: { readonly nodes: readonly Review[] } | null;
};
// Other people's pull requests are read too, because the owner may have
// reviewed them.
export const PULL_REQUESTS = ofRepository(
  ', $login: String!',
  `pullRequests(first: 50, after: $after, ${NEWEST_FIRST}) {
    ${PAGE}
    nodes {
      number title url createdAt closedAt merged additions deletions
      author { login }
      labels(first: 10) { nodes { name } }
      closingIssuesReferences(first: 20) { nodes { number repository { databaseId } } }
      reviews(first: 20, author: $login) { nodes { fullDatabaseId url submittedAt } }
    }
  }`,
);

export type Release = {
  readonly databaseId: number;
  readonly name: string | null;
  readonly tagName: string;
  readonly url: string;
  readonly publishedAt: string | null;
  readonly isDraft: boolean;
};
export const RELEASES = ofRepository(
  '',
  `releases(first: 100, after: $after, ${NEWEST_FIRST}) {
    ${PAGE}
    nodes { databaseId name tagName url publishedAt isDraft }
  }`,
);

/** Every list is optional here, because each question asks for one of them. */
export type RepositoryAnswer = {
  readonly repository: {
    readonly isPrivate: boolean;
    readonly defaultBranchRef?: {
      readonly target: { readonly history?: Page<Commit> } | null;
    } | null;
    readonly issues?: Page<Issue>;
    readonly pullRequests?: Page<PullRequest>;
    readonly releases?: Page<Release>;
  } | null;
};
