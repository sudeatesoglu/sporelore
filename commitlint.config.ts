import type { UserConfig } from '@commitlint/types';

/**
 * Commit message rules (Conventional Commits 1.0).
 *
 * This file is the only list of allowed types and scopes. Other documents
 * link here instead of copying it.
 */
const config: UserConfig = {
  extends: ['@commitlint/config-conventional'],
  rules: {
    'scope-enum': [
      2,
      'always',
      [
        // Product
        'core', // packages/core: events, places, species rules
        'collector', // packages/collector: reads activity from a source
        'garden', // packages/garden as a whole
        'scene', // packages/garden: ground, mushrooms, light
        'ui', // packages/garden: panels, search, controls, music
        'web', // apps/web: the page people publish
        'workbench', // local mode that works with git
        // Project
        'repo',
        'config',
        'tooling',
        'test',
        'docs',
        'adr',
        'readme',
        'ci',
        'deps',
        'deps-dev', // Dependabot: development dependencies
        'release',
      ],
    ],
    'scope-empty': [2, 'never'],
    'header-max-length': [2, 'always', 72],
    // Every commit explains itself with a Why/What body.
    'body-empty': [2, 'never'],
  },
};

export default config;
