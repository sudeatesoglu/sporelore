# Publishing the garden

The workflow `.github/workflows/garden.yml` collects your public work and publishes the page on GitHub Pages: once a day, and whenever you ask for it. Nothing has to run on your own computer.

## Switch it on once

1. **Settings → Pages → Build and deployment → Source: GitHub Actions.** Without this, the workflow collects and builds, but publishing fails.
2. **Actions → Garden → Run workflow**, to publish the first garden now instead of tomorrow.

The page appears at `https://<owner>.github.io/<repository>/`. The garden is always that of the repository's owner, so a copy needs no editing. For now the owner has to be a person: a copy that belongs to an organization cannot collect its garden yet.

The page is built from the `main` branch. In sporelore itself that is the released code: work merged into `dev` appears with the next release, and while `main` holds no page yet, a run only says so and publishes nothing.

## Leaving repositories out

Add a repository variable called `GARDEN_WITHOUT` (**Settings → Secrets and variables → Actions → Variables**). Its value is the names of the repositories to leave out, separated by commas: `dotfiles,homework`. A name that matches none of your public repositories is written in the run's log and otherwise ignored. The logs of a public repository can be read by anyone, so list only public repositories there.

## What it does

| Job | What it may do | Why |
|---|---|---|
| Collect and build | read this repository | the code of the page |
| Publish | find what the run built, write to Pages, prove who it is | putting the page online |
| Keep the schedule awake | switch its own workflow on | see below |

The collector uses the token GitHub gives every run. It only reads public work, so you never have to create a token yourself.

The garden file is published with the page and is never committed. A commit every day would show up as work and grow mushrooms by itself.

A day without new work is not a problem: the run publishes the same garden again.

The token of a run may ask GitHub a limited number of questions per hour. A very busy account can need more. The run then stops asking while some are left, and publishes the repositories it has read so far, the most recently active first. Its log says how many were left out. If that happens every day, leave out repositories you do not need with `GARDEN_WITHOUT`.

## When the schedule stops

GitHub turns a schedule off after 60 days without activity in a public repository. A copy of sporelore seldom changes, because its owner works in other repositories. That is why each scheduled run switches its own workflow on again, which resets the count without a commit.

GitHub does not document that switching on resets the count. If your garden stops growing anyway, open **Actions → Garden** and press **Enable workflow**.

## Changing the workflow

A pull request that changes the workflow or the collector runs it without publishing: the garden is collected and built, and the result is thrown away.
