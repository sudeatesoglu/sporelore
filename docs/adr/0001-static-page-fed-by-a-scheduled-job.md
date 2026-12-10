# ADR-0001: A static page fed by a scheduled job

- **Status:** Proposed
- **Date:** 2026-12-10

## Context

A garden needs a person's commits, issues, pull requests, reviews and releases. Three things limit how the page can get them:

- **Visitors are strangers.** Anything the page holds, such as a GitHub token, can be read by everyone who opens it.
- **GitHub limits its API.** Without a token, GraphQL refuses the request, and REST allows 60 requests per hour. One garden can need more than that.
- **Anyone should be able to have a garden.** Asking people to rent and look after a server would leave most of them out.

Nobody needs the garden to be up to the minute. Yesterday's work appearing today is fine.

## Decision

We will split the product into two halves that share only a file.

1. **A scheduled GitHub Action collects.** Once a day, and whenever its owner asks, it reads **public** activity and writes a JSON file. It uses the temporary token that GitHub gives to every run, so nobody has to create one.
2. **A static page draws.** It loads that file and nothing else. It never calls GitHub's API and never holds a token.

Three rules follow:

- **Each run builds the file from scratch.** There is no database to repair or move. If a run goes wrong, the next one puts it right.
- **The file is published with the page and is not committed.** A daily commit would fill the history and grow mushrooms by itself.
- **The file is public.** Whatever the collector writes, everyone can read, so leaving things out is the collector's job. Hiding something in the page does not protect it.

## Alternatives considered

- **Call GitHub from the visitor's browser:** always up to date and needs no job. Without a token the limit is too low, and a token in the page is a leaked token.
- **A small server that keeps the token and a cache:** allows live data and private work. Every owner would have to run, pay for and protect it.
- **One server that we run for everyone:** the easiest for owners. We would hold other people's access, carry the cost, and every garden would disappear if we stopped.
- **Commit the file every day:** gives a history of the data for free, with the problems described above.

## Consequences

- Hosting is free and simple: any place that can serve files can serve a garden.
- There is no server to attack and no secret to leak from the page.
- The collector and the page can be built and tested separately, each with an example file.
- The garden can be a day old. The page has to show when it was last updated.
- **The schedule can stop by itself.** GitHub turns off scheduled jobs in a public repository after 60 days without activity there. A copy of sporelore is exactly that kind of repository: its owner works in other ones. Issue #17 has to deal with this.
- A very large account may not fit into one run, because the token allows 1,000 GraphQL points per hour for each repository. The collector has to limit what it reads and say so when something was left out.

## What would change our mind

- Owners ask for something that cannot wait a day.
- Reading a normal account no longer fits into one run.
- The file becomes too large to load comfortably on a phone, even after splitting it into parts.

The local workbench (issue #26) is a different case. It runs on the owner's computer and will get its own record.
