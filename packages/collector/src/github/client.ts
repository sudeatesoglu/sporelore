import { CollectError } from '../collect-error.ts';

/** Sends one GraphQL query to GitHub and returns its data. */
export type Ask = <Data>(query: string, variables: Record<string, unknown>) => Promise<Data>;

/** The outside world, so that tests need neither a network nor patience. */
export type World = {
  readonly fetch: typeof globalThis.fetch;
  readonly wait: (seconds: number) => Promise<void>;
  readonly now: () => number;
};

export const realWorld: World = {
  fetch: (...args) => globalThis.fetch(...args),
  wait: (seconds) => new Promise((resolve) => setTimeout(resolve, seconds * 1000)),
  now: () => Date.now(),
};

const ADDRESS = 'https://api.github.com/graphql';
const ATTEMPTS = 4;
const TIMEOUT_MS = 30_000;
/** A longer wait is not worth a running job. The next scheduled run tries again. */
const LONGEST_WAIT = 120;
/**
 * Points of the hourly limit that are never spent. A question costs a point or
 * two, and GitHub only says what is left after answering.
 */
export const RESERVE = 25;

/**
 * GitHub's hourly limit is used up for longer than a job should wait. What was
 * collected until then is still worth keeping.
 */
export class OutOfRequests extends CollectError {}

/** What GitHub said about the hourly limit with its last answer. */
type Budget = { remaining: number; reset: number };

/** What one attempt led to: an answer, or a reason to try again after a while. */
type Attempt = { readonly data: unknown } | { readonly problem: string; readonly wait?: number };

/** The parts of GitHub's answer that are read here. */
type Answer = {
  readonly data?: unknown;
  readonly message?: string;
  readonly errors?: readonly { readonly type?: string; readonly message: string }[];
};

export function connect(token: string, world: World = realWorld): Ask {
  const key = token.trim();
  // With a line break or a space inside, fetch fails with a message that
  // contains the whole token, and job logs are public.
  if (!/^[\x21-\x7e]+$/.test(key)) {
    throw new CollectError('The GitHub token is empty or contains characters that do not belong.');
  }

  const budget: Budget = { remaining: Number.POSITIVE_INFINITY, reset: 0 };
  return async <Data>(query: string, variables: Record<string, unknown>) => {
    if (budget.remaining < RESERVE) await waitForReset(budget, world);
    let problem = '';
    for (let attempt = 1; attempt <= ATTEMPTS; attempt++) {
      const result = await tryOnce(key, world, JSON.stringify({ query, variables }), budget);
      if ('data' in result) return result.data as Data;
      problem = result.problem;
      if (attempt < ATTEMPTS) await world.wait(result.wait ?? 2 ** attempt);
    }
    throw new CollectError(`${problem} Gave up after ${ATTEMPTS} attempts.`);
  };
}

async function tryOnce(key: string, world: World, body: string, budget: Budget): Promise<Attempt> {
  let response: Response;
  let answer: Answer;
  try {
    response = await world.fetch(ADDRESS, {
      method: 'POST',
      headers: {
        authorization: `bearer ${key}`,
        'content-type': 'application/json',
        'user-agent': 'sporelore',
      },
      body,
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    answer = (await response.json()) as Answer;
  } catch {
    // Also reached when GitHub answers with an HTML error page.
    return { problem: 'GitHub did not answer properly.' };
  }

  const remaining = Number(response.headers.get('x-ratelimit-remaining') ?? Number.NaN);
  if (Number.isFinite(remaining)) {
    budget.remaining = remaining;
    budget.reset = Number(response.headers.get('x-ratelimit-reset')) || 0;
  }

  if (response.status === 401) throw new CollectError('GitHub did not accept the token.');
  if (isLimited(response, answer)) return waitForLimit(response, world.now());
  if (response.status >= 500) return { problem: `GitHub answered with ${response.status}.` };

  // Something that does not exist is an answer too: GitHub puts null in its place.
  const errors = (answer.errors ?? []).filter(({ type }) => type !== 'NOT_FOUND');
  // An error without a type is GitHub's own trouble, such as a query that took
  // too long. One with a type will not go away by asking again.
  const lasting = errors.find(({ type }) => type !== undefined && type !== 'INTERNAL');
  if (lasting) throw new CollectError(`GitHub refused the request: ${lasting.message}`);
  if (errors.length > 0) return { problem: 'GitHub could not finish the request.' };
  if (!response.ok || answer.data === undefined || answer.data === null) {
    throw new CollectError(
      `GitHub answered with ${response.status}: ${answer.message ?? 'no data'}`,
    );
  }
  return { data: answer.data };
}

function isLimited({ status, headers }: Response, { message, errors }: Answer): boolean {
  if (errors?.some(({ type }) => type === 'RATE_LIMITED')) return true;
  if (status === 429) return true;
  return (
    status === 403 &&
    (headers.has('retry-after') ||
      headers.get('x-ratelimit-remaining') === '0' ||
      /rate limit/i.test(message ?? ''))
  );
}

/** GitHub says how long to wait. Without a hint, its documentation asks for a minute. */
function waitForLimit({ headers }: Response, now: number): Attempt {
  const after = Number(headers.get('retry-after'));
  const reset = Number(headers.get('x-ratelimit-reset'));
  const untilReset = headers.get('x-ratelimit-remaining') === '0' && reset > 0;
  const wait = after > 0 ? after : untilReset ? Math.max(1, Math.ceil(reset - now / 1000) + 1) : 60;
  if (wait > LONGEST_WAIT) throw usedUp(now + wait * 1000);
  return { problem: "GitHub's request limit is used up.", wait };
}

/**
 * Below the reserve, a limit that is renewed soon is waited for, as when GitHub
 * refuses. One that was renewed already is no reason to stop.
 */
async function waitForReset(budget: Budget, world: World): Promise<void> {
  if (budget.reset <= 0) throw usedUp(0);
  const wait = Math.ceil(budget.reset - world.now() / 1000) + 1;
  if (wait > LONGEST_WAIT) throw usedUp(budget.reset * 1000);
  if (wait > 0) await world.wait(wait);
  budget.remaining = Number.POSITIVE_INFINITY;
}

/** `until` is a time in milliseconds, or 0 when GitHub did not say. */
function usedUp(until: number): OutOfRequests {
  const time = new Date(until);
  // A time too far away to write down is no time at all.
  const when =
    until > 0 && Number.isFinite(time.getTime())
      ? ` until ${time.toISOString().slice(11, 16)} UTC`
      : '';
  return new OutOfRequests(`GitHub's request limit is used up${when}.`);
}
