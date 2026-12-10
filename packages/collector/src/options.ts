import { parseArgs } from 'node:util';
import { CollectError } from './collect-error.ts';
import type { Choices } from './github/collect.ts';
import { isGitHubLogin } from './login.ts';

export const HELP = `Collects the public work of a GitHub account into a garden file.

  GITHUB_TOKEN=... pnpm collect <username> --out <file>

  --out <file>           where to write the garden
  --only <name>          use only this repository (can be repeated)
  --without <name>       leave this repository out (can be repeated)
  --max-islands <n>      how many repositories, most recently used first (30)
  --max-per-kind <n>     how many commits, issues, pull requests and releases
                         of a repository, newest first (1000 of each)
  --help                 show this text

The token only needs access to public data. Private repositories are never read.`;

export type Options = Choices & { readonly out: string };

/** Returns null when somebody asks for help. */
export function readOptions(args: readonly string[]): Options | null {
  const { values, positionals } = parse(args);
  if (values.help) return null;

  const [login, ...rest] = positionals;
  if (login === undefined) throw new CollectError('Which GitHub user? Try --help.');
  if (rest.length > 0) throw new CollectError('One GitHub user at a time. Try --help.');
  if (!isGitHubLogin(login)) {
    throw new CollectError(`${JSON.stringify(login)} cannot be a GitHub username.`);
  }
  if (!values.out) throw new CollectError('Where should the garden go? Add --out <file>.');

  return {
    login,
    out: values.out,
    only: values.only,
    without: values.without,
    maxIslands: positive('--max-islands', values['max-islands']),
    maxPerKind: positive('--max-per-kind', values['max-per-kind']),
  };
}

function parse(args: readonly string[]) {
  try {
    return parseArgs({
      args: [...args],
      allowPositionals: true,
      options: {
        out: { type: 'string' },
        only: { type: 'string', multiple: true, default: [] },
        without: { type: 'string', multiple: true, default: [] },
        'max-islands': { type: 'string', default: '30' },
        'max-per-kind': { type: 'string', default: '1000' },
        help: { type: 'boolean', default: false },
      },
    });
  } catch (error) {
    throw new CollectError(`${error instanceof Error ? error.message : error}. Try --help.`);
  }
}

function positive(name: string, typed: string): number {
  const value = Number(typed);
  if (!/^\d+$/.test(typed) || !Number.isSafeInteger(value) || value < 1) {
    throw new CollectError(`${name} has to be a whole number, 1 or more.`);
  }
  return value;
}
