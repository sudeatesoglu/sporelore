# sporelore

**The story growing under your code.** Every commit, issue, pull request, review and release becomes a mushroom in a 3D garden you can turn, search and walk back through time.

![Seven mossy islands full of mushrooms, one for each repository](docs/assets/garden-day.jpg)

> **Status:** the first release, [v0.1.0](https://github.com/sudeatesoglu/sporelore/releases/tag/v0.1.0), is out. The pictures show a made-up garden.

## The idea

A mushroom is the small visible part of a large network under the ground. Work is like that too: people see the result, not what it grew from. *Spore* + *lore*: each commit is a spore, and the garden is the story they grew into.

- **Each repository is an island.** It grows outwards as you work on it.
- **Each kind of work is a real species.** A feature grows a fly agaric, a fix grows a penny bun, documentation grows a parasol. An open issue is a button still under its veil, and it opens when the issue is solved.
- **Threads connect related work.** Select a pull request to see the mycelium leading to the issue it solved.
- **Nothing wilts.** A quiet month is not punished. Old islands only gather moss.

![Up close: fly agarics, chanterelles, parasols, morels, blewits and many more among the grass and tree stumps](docs/assets/garden-close.jpg)

![The same island at night: glowing mushrooms light the grass, and warm light shines from the tree stumps](docs/assets/garden-night.jpg)

## What it is for

- Open any mushroom on GitHub
- Search everything you ever made, and see what is still open
- Share a link to one project's island, in a CV for example
- Watch the garden grow from your first commit, with a little music

## Grow your own garden

You need a personal GitHub account. Accounts of organizations are not supported yet.

1. **Make your copy.** At the top of this page, press **Use this template → Create a new repository**. Choose **Public**: GitHub Pages is free for public repositories. The name becomes part of the address, for example `garden`.

   <img src="docs/assets/setup/use-template.png" alt="The green Use this template button, open, with Create a new repository at the top" width="265">

2. **Turn on Pages.** In your copy, open **Settings → Pages**, and under **Build and deployment** set **Source** to **GitHub Actions**.

   <img src="docs/assets/setup/pages-source.png" alt="Build and deployment, with Source set to GitHub Actions" width="420">

3. **Grow the first garden.** Open **Actions**. If GitHub asks whether to enable workflows, press the green button. Then choose **Garden** on the left, press **Run workflow**, and run it on `main`.

   <img src="docs/assets/setup/run-workflow.png" alt="The Run workflow window: use workflow from main, then the green Run workflow button" width="300">

When the run has a green tick, your garden is at `https://<your-username>.github.io/<repository>/`. From then on it grows by itself once a day. You never have to make a token or run anything on your own computer.

[docs/publishing.md](docs/publishing.md) explains what the workflow does and what to do if it stops.

### Your copy

- **It grows its own island.** Your copy is one of your public repositories, so it appears in your garden too, as a small island. To leave it out, add its name to `GARDEN_WITHOUT` (see [Leaving a repository out](#leaving-a-repository-out)).
- **Dependabot is set up for sporelore itself.** Its weekly updates look for a `dev` branch, which your copy does not have, so they do not run there. You can delete `.github/dependabot.yml` in your copy. If security updates are turned on for your account, they still open pull requests against `main` when a tool has a known problem, and you can merge them.

## What is collected

The garden is made from what anyone can already see on your GitHub profile:

- your **public repositories** that are not forks, up to 30, the most recently used first
- in each of them: your **commits** on the main branch, the **issues** and **pull requests** you opened, your **reviews**, and **releases**
- for each of these: the title, the date, the labels, the link, and for a pull request how many lines it changed. A review keeps the title of the pull request it was written on.
- your name and profile link, and each repository's description and website

It is **not** collected: private repositories, forks, code, file contents, comments, or anything from other people's repositories. The collector uses only the token GitHub gives the workflow, which cannot reach your other repositories' private data, and the page has no token at all.

The collected garden is published with the page, as a file called `garden.json`, and is never committed to your copy.

### Leaving a repository out

In your copy, open **Settings → Secrets and variables → Actions → Variables** and add a variable called `GARDEN_WITHOUT`. Its value is the names of the repositories to leave out, separated by commas, for example `dotfiles,homework`. The next run grows the garden without them. Only list public repositories: a name that is not found is written in the run's log, and the logs of a public repository can be read by anyone.

## Taking the garden down

- **Stop it growing:** open **Actions → Garden**, and in the **⋯** menu choose **Disable workflow**. The last garden stays online.
- **Take the page offline:** first stop it growing as above, otherwise the next daily run publishes the page again. Then open **Settings → Pages** and press **Unpublish site**.
- **Remove everything:** delete your copy in **Settings → General → Delete this repository**. The page goes away with it.

## How it works

1. A scheduled GitHub Action reads your **public** activity and writes it to a plain JSON file.
2. A static page turns that file into the garden. There is no server, and no token ever reaches the browser.

## Roadmap

| Milestone | Goal |
|---|---|
| **v0.1 First garden** | Anyone can grow a garden from their own GitHub account |
| **v0.2 Useful garden** | Search, project links, changed files and diffs, a picture for your profile README |
| **v0.3 More gardens** | Blog posts, projects and hobbies grow too; embed the garden in your own site |
| **v0.4 Local workbench** | Run it on your own computer to see uncommitted changes and make commits |

## Development

```sh
corepack enable
pnpm install
pnpm dev
```

[CONTRIBUTING.md](CONTRIBUTING.md) explains the folders and how a change travels. Security problems: see [SECURITY.md](SECURITY.md).

## License

[MIT](LICENSE). Copy it, change it and grow your own.
