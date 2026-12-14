import { spawnSync } from 'node:child_process';
import { cpSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

// The borders between packages only help if the rules really catch a mistake.
// This runs Biome with our own configuration on small files that each break
// (or keep) one rule, in a temporary copy of the folder structure.
const root = join(import.meta.dirname, '..');

const PLUGIN = 'plugin';
const IMPORTS = 'lint/style/noRestrictedImports';
const GLOBALS = 'lint/style/noRestrictedGlobals';

type Case = { what: string; file: string; code: string; caughtBy: string | null };

const inCore = (what: string, code: string, caughtBy: string | null): Case => ({
  what: `core: ${what}`,
  file: `packages/core/src/${what.replaceAll(' ', '-')}.ts`,
  code: `${code}\n`,
  caughtBy,
});

const cases: Case[] = [
  inCore('plain logic', 'export const twice = (n: number): number => n * 2;', null),
  inCore('date of an event', 'export const t = (iso: string) => new Date(iso).getTime();', null),
  inCore('its own files', "export { hash } from './random.ts';", null),
  inCore('random number', 'export const n = Math.random();', PLUGIN),
  inCore('borrowed random function', 'export const next = Math.random;', PLUGIN),
  inCore('clock', 'export const now = Date.now();', PLUGIN),
  inCore('current date', 'export const today = new Date();', PLUGIN),
  inCore('3D library', "export { Scene } from 'three';", IMPORTS),
  inCore('3D library add-on', "export * from 'three/addons/controls/OrbitControls.js';", IMPORTS),
  inCore('file system', "export { readFileSync } from 'node:fs';", IMPORTS),
  inCore('another package', "export { mountGarden } from '@sporelore/garden';", IMPORTS),
  inCore('a path around', "export { mountGarden } from '../../garden/src/mount.ts';", IMPORTS),
  inCore('network', "export const answer = fetch('https://example.com');", GLOBALS),
  inCore('page', 'export const title = document.title;', GLOBALS),
  {
    what: 'collector: the garden',
    file: 'packages/collector/src/example.ts',
    code: "export { mountGarden } from '@sporelore/garden';\n",
    caughtBy: IMPORTS,
  },
  {
    what: 'garden: the collector',
    file: 'packages/garden/src/example.ts',
    code: "export { isGitHubLogin } from '@sporelore/collector';\n",
    caughtBy: IMPORTS,
  },
  {
    what: 'garden: a path around',
    file: 'packages/garden/src/around.ts',
    code: "export { isGitHubLogin } from '../../collector/src/login.ts';\n",
    caughtBy: IMPORTS,
  },
  {
    what: 'garden: the core',
    file: 'packages/garden/src/core.ts',
    code: "export { randomFrom } from '@sporelore/core';\n",
    caughtBy: null,
  },
  ...[
    ['text as text', 'export const show = (p: Element, t: string) => p.append(t);', null],
    [
      'HTML from text',
      'export const show = (p: Element, t: string) => { p.innerHTML = t; };',
      PLUGIN,
    ],
    ['more HTML', 'export const show = (p: Element, t: string) => { p.innerHTML += t; };', PLUGIN],
    [
      'replaced HTML',
      'export const show = (p: Element, t: string) => { p.outerHTML = t; };',
      PLUGIN,
    ],
    ['written HTML', 'export const show = (t: string) => document.write(t);', PLUGIN],
    [
      'HTML next to it',
      "export const show = (p: Element, t: string) => p.insertAdjacentHTML('beforeend', t);",
      PLUGIN,
    ],
  ].flatMap(([what, code, caughtBy]) =>
    ['packages/garden', 'apps/web'].map(
      (place): Case => ({
        what: `${place}: ${what}`,
        file: `${place}/src/${what?.replaceAll(' ', '-')}.ts`,
        code: `${code}\n`,
        caughtBy: caughtBy ?? null,
      }),
    ),
  ),
];

describe('our own lint rules', () => {
  let folder = '';
  const found = new Map<string, string[]>();

  beforeAll(() => {
    folder = mkdtempSync(join(tmpdir(), 'sporelore-lint-'));
    const config = JSON.parse(readFileSync(join(root, 'biome.json'), 'utf8'));
    config.vcs = { enabled: false };
    writeFileSync(join(folder, 'biome.json'), JSON.stringify(config));
    cpSync(join(root, 'lint'), join(folder, 'lint'), { recursive: true });
    for (const { file, code } of cases) {
      mkdirSync(dirname(join(folder, file)), { recursive: true });
      writeFileSync(join(folder, file), code);
    }

    const run = spawnSync(
      process.execPath,
      [
        join(root, 'node_modules/@biomejs/biome/bin/biome'),
        'lint',
        '--reporter=json',
        'packages',
        'apps',
      ],
      { cwd: folder, encoding: 'utf8' },
    );
    const report = JSON.parse(run.stdout);
    for (const { category, location } of report.diagnostics) {
      const path = typeof location.path === 'string' ? location.path : location.path.file;
      found.set(path, [...(found.get(path) ?? []), category]);
    }
  });

  afterAll(() => rmSync(folder, { recursive: true, force: true }));

  it.each(cases)('$what', ({ file, caughtBy }) => {
    expect(found.get(file) ?? []).toEqual(caughtBy === null ? [] : [caughtBy]);
  });
});
