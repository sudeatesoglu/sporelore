import { describe, expect, it } from 'vitest';
import { isGitHubLogin } from './login.ts';

describe('isGitHubLogin', () => {
  it.each(['octocat', 'a', 'Some-User-42', 'old-', 'old--name', 'jane_company', 'x'.repeat(39)])(
    'accepts %s',
    (login) => {
      expect(isGitHubLogin(login)).toBe(true);
    },
  );

  it.each(['', '-a', 'a b', 'a?b=c', 'a/b', '../x', 'a\n', 'é', 'x'.repeat(40)])(
    'rejects %j',
    (login) => {
      expect(isGitHubLogin(login)).toBe(false);
    },
  );
});
