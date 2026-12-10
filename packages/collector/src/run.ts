import { renameSync, rmSync, writeFileSync } from 'node:fs';
import { GardenDataError, readGardenData } from '@sporelore/core';
import { CollectError } from './collect-error.ts';
import { connect, realWorld, type World } from './github/client.ts';
import { collectFromGitHub } from './github/collect.ts';
import { HELP, readOptions } from './options.ts';

/** Runs the command and returns its exit code. */
export async function run(
  args: readonly string[],
  env: Readonly<Record<string, string | undefined>>,
  print: (line: string) => void,
  world: World = realWorld,
): Promise<number> {
  try {
    const options = readOptions(args);
    if (!options) {
      print(HELP);
      return 0;
    }
    const token = env['GITHUB_TOKEN'];
    if (!token) throw new CollectError('GITHUB_TOKEN is not set. Try --help.');

    const garden = await collectFromGitHub(connect(token, world), options, world.now(), print);
    const json = `${JSON.stringify(garden, null, 1)}\n`;
    // The page reads the file with the same function, so what passes here
    // can be drawn there.
    readGardenData(json);
    replaceFile(options.out, json);

    const events = garden.islands.reduce((sum, island) => sum + island.events.length, 0);
    print(`Wrote ${options.out}. Islands: ${garden.islands.length}, events: ${events}.`);
    return 0;
  } catch (error) {
    if (!(error instanceof CollectError || error instanceof GardenDataError)) throw error;
    print(`Nothing was written. ${error.message}`);
    return 1;
  }
}

/**
 * Writes next to the old file and then swaps the two, so that a full disk or a
 * stopped job never leaves half a garden behind.
 */
function replaceFile(path: string, content: string): void {
  const draft = `${path}.draft`;
  try {
    writeFileSync(draft, content);
    renameSync(draft, path);
  } catch (error) {
    rmSync(draft, { force: true });
    throw new CollectError(
      `${path} could not be written: ${error instanceof Error ? error.message : error}`,
    );
  }
}
