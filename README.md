# sporelore

**The story growing under your code.** Every commit, issue, pull request, review and release becomes a mushroom in a 3D garden you can turn, search and walk back through time.

![A large mossy island full of mushrooms, with smaller islands around it](docs/assets/prototype-day.jpg)

> **Status:** early development. The pictures show the prototype; there is nothing to install yet.

## The idea

A mushroom is the small visible part of a large network under the ground. Work is like that too: people see the result, not what it grew from. *Spore* + *lore*: each commit is a spore, and the garden is the story they grew into.

- **Each repository is an island.** It grows outwards as you work on it.
- **Each kind of work is a real species.** A feature grows a fly agaric, a fix grows a penny bun, documentation grows a parasol. An open issue is a button still under its veil, and it opens when the issue is solved.
- **Threads connect related work.** Select a pull request to see the mycelium leading to the issue it solved.
- **Nothing wilts.** A quiet month is not punished. Old islands only gather moss.

![Fly agarics, morels, ink caps and chanterelles seen up close](docs/assets/prototype-close.jpg)

## What it is for

- Open any mushroom on GitHub
- Search everything you ever made, and see what is still open
- Share a link to one project's island, in a CV for example
- Watch the garden grow from your first commit, with a little music

## How it will work

1. A scheduled GitHub Action reads your **public** activity and writes it to a plain JSON file.
2. A static page turns that file into the garden. There is no server, and no token ever reaches the browser.

The goal of the first release is that anyone can press **Use this template**, turn on GitHub Pages, and have their own garden.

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
