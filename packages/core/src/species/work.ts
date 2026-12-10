import type { GardenEvent } from '../garden-data.ts';

/** What an event was about, if its author said so. */
export type Work =
  | 'fix'
  | 'feature'
  | 'docs'
  | 'tests'
  | 'performance'
  | 'refactoring'
  | 'style'
  | 'build'
  | 'ci'
  | 'chore';

/**
 * The words people use, in titles ("fix: ring once") and in labels ("bug").
 * When labels say several things, the first line that matches wins: a bug in
 * the documentation is a bug.
 */
const WORDS: Readonly<Record<Work, readonly string[]>> = {
  fix: ['fix', 'bugfix', 'hotfix', 'bug', 'defect', 'regression'],
  feature: ['feat', 'feature', 'feature request', 'enhancement'],
  docs: ['docs', 'doc', 'documentation'],
  tests: ['test', 'tests', 'testing'],
  performance: ['perf', 'performance'],
  refactoring: ['refactor', 'refactoring', 'tech debt'],
  style: ['style'],
  build: ['build', 'deps', 'dependencies', 'tooling'],
  ci: ['ci'],
  chore: ['chore', 'maintenance'],
};

/**
 * The title decides before the labels, because it describes this one event. It
 * is read as a Conventional Commit: "type(scope)!: what changed".
 */
export function workOf({ title, labels = [] }: GardenEvent): Work | undefined {
  const type = /^\s*(\w+)(\([^)]*\))?!?:/.exec(title)?.[1];
  return (type && workCalled([type])) || workCalled(labels.map(withoutGroup));
}

/** Many projects sort their labels into groups: "type: bug" or "kind/feature". */
const withoutGroup = (label: string): string => label.replace(/^.*[:/]/, '');

function workCalled(texts: readonly string[]): Work | undefined {
  const said = new Set(texts.map((text) => text.trim().toLowerCase().replaceAll('-', ' ')));
  for (const [work, words] of Object.entries(WORDS)) {
    if (words.some((word) => said.has(word))) return work as Work;
  }
  return undefined;
}
