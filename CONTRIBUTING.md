# Contributing to sporelore

Thank you for wanting to help. For anything bigger than a bug fix, please open an issue first, so we can agree on the approach before you write code.

## Set up

You need Node.js 24 or newer and pnpm. Run `corepack enable` once to get the pnpm version this repository uses.

```sh
pnpm install     # also installs the git hooks
pnpm dev         # the page, with live reload
pnpm lint        # style and package borders
pnpm typecheck
pnpm test
pnpm build
```

`pnpm dev` shows a small example garden. To see a real one, collect it first:

```sh
GITHUB_TOKEN=$(gh auth token) pnpm collect <username> --out apps/web/public/garden.local.json
VITE_GARDEN=garden.local.json pnpm dev
```

Git ignores `*.local.json`, so your garden never ends up in a commit and the example stays as it is. `pnpm collect --help` lists the options. Only public repositories are read, whatever the token can see.

To see how the page copes with a busy account, make up a large garden instead: `pnpm sample 6000`, then `VITE_GARDEN=sample.local.json pnpm dev`. [`docs/performance.md`](docs/performance.md) says what a picture may cost and how that is checked.

## Where things live

| Folder | What it does | What it may not know |
|---|---|---|
| `packages/core` | Events, places and species. Pure logic | Files, the network, the page, the clock, Three.js |
| `packages/collector` | Reads activity and writes the garden data | How the garden is drawn |
| `packages/garden` | The 3D scene and the interface around it | Where the data came from |
| `apps/web` | The page people publish | |

`pnpm lint` fails when a package crosses one of these borders, and `lint/boundaries.test.ts` checks that it really does.

The core gives the same answer for the same input, always. That is why a mushroom stays in its place between two visits. Use `randomFrom(seed)` instead of `Math.random()`.

The collector and the garden share one file. [`docs/garden-data.md`](docs/garden-data.md) describes it.

Want to add a mushroom? [`docs/species.md`](docs/species.md) shows how.

Every day, `.github/workflows/garden.yml` collects the owner's garden and publishes the page. [`docs/publishing.md`](docs/publishing.md) explains it.

The larger decisions, and the alternatives we turned down, are in [`docs/adr`](docs/adr/README.md).

## How a change travels

1. Pick an issue and say that you are working on it.
2. Branch from `dev`: `<type>/<issue>-<short-name>`, for example `feat/4-event-format`.
3. Commit with [Conventional Commits](https://www.conventionalcommits.org) and a body that says why and what. The template is [`.gitmessage`](.gitmessage), and the allowed types and scopes are in [`commitlint.config.ts`](commitlint.config.ts).
4. Open a pull request into `dev` with `Closes #<issue>`. GitHub suggests `main`, the default branch, so choose `dev` as the base. Its title becomes the commit message, so keep it within 72 characters.
5. `CI passed` has to be green. It covers lint, types, tests, build, commit messages and the title. Nobody can push to `dev` or `main` directly, the maintainer included.

`dev` collects finished work. `main` only receives `dev`, when there is a release.

Dependabot opens its weekly updates against `dev`. Its security updates always open against `main`, without the settings in `dependabot.yml`, and CI stops them there. Close such a pull request, make the same update on a branch from `dev` like any other change, and release it soon: the alert closes when `main` has the fix.

Small pull requests are easier to review than large ones. Tests come with the change.

## License

Contributions are released under the [MIT License](LICENSE), like the rest of the project.
