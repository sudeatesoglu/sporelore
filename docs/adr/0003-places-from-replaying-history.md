# ADR-0003: Places come from replaying history

- **Status:** Proposed
- **Date:** 2026-12-11

## Context

People should recognise their garden. A mushroom they know has to be where it was yesterday, on every device, also after the garden has grown.

ADR-0001 and ADR-0002 leave no room for the simplest solution, which is to write down where everything stands: each run starts from nothing, and the file has facts, not looks. Places have to be worked out again every time, from the events alone.

That has a limit nobody can remove. If two mushrooms would each stand in the same spot when alone, one has to give way when both exist. And events do arrive late: a commit made on Monday can be pushed on Wednesday. The prototype filled the next free cell, so on real gardens one such commit moved between 22 and 50 percent of an island's mushrooms.

## Decision

We will **play the garden's history again from the start**, for mushrooms and for islands. Everything takes its place in order of time and only looks at what was there before it.

- **Mushrooms stand in beds.** An island grows in rings, each half as much larger than the one before. A mushroom takes a random free cell of the current ring, drawn from its id. A late arrival then changes a few places, about 3 to 6 percent on the same gardens.
- **A pull request takes the free cell closest to the issue it solves.** Its commits and reviews stand at its foot and take no ground from others.
- **Islands get room for about three times their size.** One that outgrows its room takes the closest place that is large enough. Others never move because of it.
- **The window plays no part.** Fitting the garden into it is the work of the camera.

## Alternatives considered

- **Save the places in the file or the browser:** nothing would ever move. A lost file would scatter the garden, two devices could disagree, and better rules could never reach old gardens.
- **A place from the id alone, whatever else exists:** nothing would ever move either, but mushrooms would grow into each other or be spread over an almost empty island.
- **The next free cell, as in the prototype:** the simplest and densest. One late commit moves everything after it.
- **Pack the islands again each time, the largest in the middle:** the tightest picture. Any growth can rearrange the whole sea.

## Consequences

- The same file gives the same garden everywhere, without storage.
- New events never move a mushroom, which a test checks on many made-up gardens.
- An island moves alone, and only when it outgrows its room: 3 times in the whole history of the garden we tried.
- There is more open sea between islands than in the prototype.
- The timeline has to place the whole garden first and then hide what came later.
- **Changing any of these numbers moves the mushrooms in every garden.** After the first release that needs a good reason and a line in the release notes.

## What would change our mind

- People notice mushrooms moving in everyday use.
- Working out the places takes noticeable time on a phone. An island with 5,000 events takes about 0.2 seconds on a laptop.
