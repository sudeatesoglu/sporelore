import { describe, expect, it } from 'vitest';
import { connect, type World } from './client.ts';

const NOW = Date.parse('2026-06-01T03:00:00Z');
const TOKEN = 'ghp_verysecret';

type Reply = Response | Error;
const ok = () => Response.json({ data: { fine: true } });

/** Answers with each reply once, then keeps giving the last one. */
function replying(...replies: (() => Reply)[]) {
  const waits: number[] = [];
  const calls: RequestInit[] = [];
  const world: World = {
    fetch: async (_, init) => {
      calls.push(init ?? {});
      const reply = (replies[calls.length - 1] ?? replies.at(-1))?.() ?? ok();
      if (reply instanceof Error) throw reply;
      return reply;
    },
    wait: async (seconds) => {
      waits.push(seconds);
    },
    now: () => NOW,
  };
  return { waits, calls, ask: () => connect(TOKEN, world)('query { x }', {}) };
}

const limited =
  (status: number, headers: Record<string, string>, message = 'slow down') =>
  () =>
    Response.json({ message }, { status, headers });

describe('connect', () => {
  it('returns the data', async () => {
    const { ask, calls } = replying(ok);
    expect(await ask()).toEqual({ fine: true });
    expect(new Headers(calls[0]?.headers).get('authorization')).toBe(`bearer ${TOKEN}`);
  });

  it.each<[string, () => Reply]>([
    ['the network fails', () => new TypeError('fetch failed')],
    ['GitHub has an error', () => Response.json({}, { status: 502 })],
    ['GitHub sends a web page', () => new Response('<html>', { status: 504 })],
    [
      'a query takes too long',
      () => Response.json({ errors: [{ message: 'Something went wrong' }] }),
    ],
  ])('tries again when %s', async (_, reply) => {
    const { ask, waits } = replying(reply, reply, ok);
    expect(await ask()).toEqual({ fine: true });
    expect(waits).toEqual([2, 4]);
  });

  it('gives up after four attempts', async () => {
    const { ask, calls, waits } = replying(() => Response.json({}, { status: 502 }));
    await expect(ask()).rejects.toThrow('GitHub answered with 502. Gave up after 4 attempts.');
    expect(calls).toHaveLength(4);
    expect(waits).toHaveLength(3);
  });

  it.each<[string, () => Reply, string]>([
    ['a wrong token', () => Response.json({}, { status: 401 }), 'did not accept the token'],
    [
      'a wrong question',
      () => Response.json({ errors: [{ type: 'FORBIDDEN', message: 'Not yours' }] }),
      'refused the request: Not yours',
    ],
    [
      'another refusal',
      () => Response.json({ message: 'Blocked' }, { status: 403 }),
      '403: Blocked',
    ],
    ['an empty answer', () => Response.json({}), '200: no data'],
  ])('does not repeat %s', async (_, reply, message) => {
    const { ask, calls } = replying(reply);
    await expect(ask()).rejects.toThrow(message);
    expect(calls).toHaveLength(1);
  });

  it('passes on that something does not exist', async () => {
    const { ask } = replying(() =>
      Response.json({ data: { user: null }, errors: [{ type: 'NOT_FOUND', message: 'No user' }] }),
    );
    expect(await ask()).toEqual({ user: null });
  });
});

describe('request limits', () => {
  const inSeconds = (seconds: number) => ({
    'x-ratelimit-remaining': '0',
    'x-ratelimit-reset': String(NOW / 1000 + seconds),
  });

  it.each<[string, () => Reply, number]>([
    ['as long as GitHub asks', limited(429, { 'retry-after': '7' }), 7],
    ['until the limit is renewed', limited(403, inSeconds(30)), 31],
    ['a second when that moment has passed', limited(403, inSeconds(-5)), 1],
    ['a minute without a hint', limited(403, {}, 'You have exceeded a secondary rate limit'), 60],
    [
      'also when the limit arrives as a normal answer',
      () =>
        Response.json(
          { errors: [{ type: 'RATE_LIMITED', message: 'limit' }] },
          { headers: inSeconds(10) },
        ),
      11,
    ],
  ])('waits %s', async (_, reply, seconds) => {
    const { ask, waits } = replying(reply, ok);
    expect(await ask()).toEqual({ fine: true });
    expect(waits).toEqual([seconds]);
  });

  it('stops instead of waiting for an hour', async () => {
    const { ask, waits } = replying(limited(403, inSeconds(1800)));
    await expect(ask()).rejects.toThrow('used up until 03:30 UTC');
    expect(waits).toEqual([]);
  });
});

describe('the token', () => {
  it.each(['', ' ', 'two words', 'ghp_secret\nX'])(
    'is refused as %j without repeating it',
    (token) => {
      expect(() => connect(token)).toThrow(
        'The GitHub token is empty or contains characters that do not belong.',
      );
    },
  );

  it('may end with a line break, as a file or a command leaves one', () => {
    expect(() => connect(`${TOKEN}\n`)).not.toThrow();
  });

  it('is in no error message', async () => {
    const { ask } = replying(() => new TypeError(`bad header: bearer ${TOKEN}`));
    const error = await ask().catch((reason: unknown) => reason);
    expect(String(error)).toContain('did not answer');
    expect(`${error} ${JSON.stringify(error)}`).not.toContain(TOKEN);
  });
});
