# ADR-0002: One event format for every source

- **Status:** Proposed
- **Date:** 2026-12-10

## Context

The first garden grows from GitHub. Later ones should grow from blog posts, projects and hobbies, and some gardens may mix several sources.

If the scene knew about GitHub, each new source would add conditions to it: "if this is a pull request from GitHub, else if this is a post". The scene is the largest and least testable part of the product, so it is the worst place for that to happen.

## Decision

Every source translates its own data into **one shared format**, defined in `packages/core`. Everything after that point reads only this format.

```
GitHub ──┐
blog   ──┼─► garden data ─► place and species ─► scene
by hand ─┘   (collector)          (core)         (garden)
```

- **A garden has islands, and an island has events.** A repository is an island. A blog can be one too.
- **An event says what happened:** a permanent id, a kind, a title, a date, a link and, when it has them, its relations to other events.
- **The kind is a plain word from one list in the core,** such as `commit`, `issue` or `post`. A source picks the nearest word. Visitors see it, so it should be the word they already use.
- **What an event does comes from its fields, never from its source.** An unopened button is drawn because the event is marked as open, and a thread because it has a relation. The code that draws never asks which service an event came from.
- **The file has facts, not looks.** Species, colours and places are not in it. The core works them out from the facts, in the same way every time.
- **The file has a version number.** A page that meets a newer version says so in words.

The exact fields are decided in issue #4. This record only fixes the principle.

## Alternatives considered

- **Let the scene read GitHub's answers directly:** the quickest start and one step fewer. Each new source, and each change GitHub makes, would reach the scene.
- **A separate garden for each source:** each could be simpler. Search, timeline, music and accessibility would be written again for each one, and a mixed garden would be impossible.
- **Let each source choose species and places:** gives sources full freedom. The same kind of work would look different depending on where it came from, and new artwork would need new data.
- **Use an existing standard such as ActivityStreams:** it has a vocabulary for much of this. It was made for exchanging messages between social networks, and we would use a small corner of it. We can still export to it later.

## Consequences

- A new source is one translator and its tests. The scene does not change.
- The scene can be tested with a few events written by hand, without GitHub.
- New artwork and better placing rules also apply to old events, because looks are not stored.
- Details that only one source has are lost, unless they are useful enough to become a field for everyone.
- The format becomes a promise. Changing a field means a new version number, and changing how ids are made would move mushrooms that people already know.

## What would change our mind

- A second source needs so many fields of its own that the shared format becomes a list of exceptions.
- Working out places and species in the browser becomes too slow. Then the job could do it in advance, with the same code.
