import { mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { readGardenData } from '@sporelore/core';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { World } from './github/client.ts';
import { type FakeRepository, fakeGitHub } from './github/fake-github.ts';
import { run } from './run.ts';

const TOKEN = 'ghp_verysecret';

describe('run', () => {
  let folder: string;
  let file: string;
  let printed: string[];

  beforeEach(() => {
    folder = mkdtempSync(join(tmpdir(), 'sporelore-run-'));
    file = join(folder, 'garden.json');
    printed = [];
  });
  afterEach(() => rmSync(folder, { recursive: true, force: true }));

  const start = (
    args: string[],
    world: World,
    env: Record<string, string> = { GITHUB_TOKEN: TOKEN },
  ) => run(args, env, (line) => printed.push(line), world);
  const tea: FakeRepository = { name: 'tea', commits: [{}, {}] };

  it('writes a garden that can be read', async () => {
    expect(await start(['octocat', '--out', file], fakeGitHub([tea]).world)).toBe(0);
    expect(readGardenData(readFileSync(file, 'utf8')).islands[0]?.events).toHaveLength(2);
    expect(readdirSync(folder)).toEqual(['garden.json']);
    expect(printed.at(-1)).toContain('Islands: 1, events: 2.');
  });

  it('never writes or prints the token', async () => {
    await start(['octocat', '--out', file], fakeGitHub([tea]).world);
    expect(readFileSync(file, 'utf8') + printed.join()).not.toContain(TOKEN);
  });

  it.each<[string, () => World]>([
    [
      'GitHub stops answering',
      () => ({ ...fakeGitHub([]).world, fetch: async () => Response.json({}, { status: 500 }) }),
    ],
    [
      'GitHub sends something the page could not show',
      () => fakeGitHub([{ ...tea, url: 'javascript:alert(1)' }]).world,
    ],
  ])('keeps the old garden when %s', async (_, world) => {
    writeFileSync(file, 'the old garden');
    expect(await start(['octocat', '--out', file], world())).toBe(1);
    expect(readFileSync(file, 'utf8')).toBe('the old garden');
    expect(readdirSync(folder)).toEqual(['garden.json']);
    expect(printed.at(-1)).toMatch(/^Nothing was written\./);
  });

  it('says when the file cannot be written', async () => {
    const nowhere = join(folder, 'missing', 'garden.json');
    expect(await start(['octocat', '--out', nowhere], fakeGitHub([tea]).world)).toBe(1);
    expect(printed.at(-1)).toContain('could not be written');
  });

  it('asks for a token', async () => {
    expect(await start(['octocat', '--out', file], fakeGitHub([tea]).world, {})).toBe(1);
    expect(printed).toEqual(['Nothing was written. GITHUB_TOKEN is not set. Try --help.']);
  });

  it('helps without a token', async () => {
    expect(await start(['--help'], fakeGitHub([]).world, {})).toBe(0);
    expect(printed[0]).toContain('pnpm collect <username>');
  });

  it('does not hide a mistake in our own code', async () => {
    const broken: World = {
      ...fakeGitHub([]).world,
      now: () => {
        throw new RangeError('bug');
      },
    };
    await expect(start(['octocat', '--out', file], broken)).rejects.toThrow('bug');
  });
});
