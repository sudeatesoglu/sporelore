import { describe, expect, it } from 'vitest';
import { readOptions } from './options.ts';

describe('readOptions', () => {
  it('has sensible defaults', () => {
    expect(readOptions(['octocat', '--out', 'garden.json'])).toEqual({
      login: 'octocat',
      out: 'garden.json',
      only: [],
      without: [],
      maxIslands: 30,
      maxPerKind: 1000,
    });
  });

  it('reads every option', () => {
    const typed =
      'octocat --out g.json --only tea --only cup --without pot --max-islands 5 --max-per-kind 50';
    expect(readOptions(typed.split(' '))).toEqual({
      login: 'octocat',
      out: 'g.json',
      only: ['tea', 'cup'],
      without: ['pot'],
      maxIslands: 5,
      maxPerKind: 50,
    });
  });

  it('gives way to a question for help', () => {
    expect(readOptions(['--help'])).toBeNull();
  });

  it.each([
    ['', 'Which GitHub user?'],
    ['a b --out g', 'One GitHub user at a time'],
    ['a/../b --out g', 'cannot be a GitHub username'],
    ['octocat', 'Add --out'],
    ['octocat --out g --max-islands 0', '--max-islands has to be a whole number'],
    ['octocat --out g --max-per-kind 1e3', '--max-per-kind has to be a whole number'],
    ['octocat --out g --colour red', '--colour'],
  ])('explains what is wrong with "%s"', (typed, message) => {
    expect(() => readOptions(typed.split(' ').filter(Boolean))).toThrow(message);
  });
});
