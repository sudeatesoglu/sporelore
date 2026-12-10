# ADR-0003: Places come from replaying history

- **Status:** Accepted
- **Date:** 2026-12-11

## Context

A garden should grow with the work in it: more work, more mushrooms, more land. It should also stay recognisable. A mushroom people know has to be in the same spot of its island tomorrow, on every device.

ADR-0001 and ADR-0002 leave no room for the simplest solution, which is to write down where everything stands: each run starts from nothing, and the file has facts, not looks. Places have to be worked out again every time, from the events alone.

That has a limit nobody can remove. If two mushrooms would each stand in the same spot when alone, one has to give way when both exist. And events do arrive late: a commit made on Monday can be pushed on Wednesday. The prototype filled the next free cell, so on a real garden one such commit moved between 21 and 50 percent of an island's mushrooms.

## Decision

We will **play the garden's history again from the start**, for mushrooms and for islands. Everything takes its place in order of time and only looks at what was there before it.

- **Mushrooms stand in beds.** An island grows in rings, each a third larger than the one before. A mushroom takes a random free cell of the current ring, drawn from its id. Something new never moves it on its island, and a late arrival changes only a few places: 2 to 9 percent on the same garden.
- **A pull request takes the free cell closest to the issue it solves.** Its commits and reviews stand at its foot and take no ground from others.
- **Land grows with the mushrooms.** An island is as large as its beds, and it only ever grows.
- **The water between neighbours is always equally wide.** When an island grows, it pushes its neighbours away and they push theirs, like drifting continents. Large islands move less than small ones.
- **The window plays no part.** Fitting the garden into it is the work of the camera.

## Alternatives considered

- **Islands that never move, with room reserved for growth:** the calmest map. Small islands would lie lost in an empty sea, and the water between islands would say nothing but "reserved".
- **Save the places in the file or the browser:** nothing would move without a reason. A lost file would scatter the garden, two devices could disagree, and better rules could never reach old gardens.
- **A place from the id alone, whatever else exists:** mushrooms would never move at all, but they would grow into each other or be spread over an almost empty island.
- **The next free cell, as in the prototype:** the simplest and densest. One late commit moves everything after it.
- **Pack the islands again each time, the largest in the middle:** the tightest picture. Any growth can rearrange the whole sea, so islands would jump instead of drift.

## Consequences

- The same file gives the same garden everywhere, without storage.
- Growth can be seen: the land gets larger and the garden gets wider.
- Islands drift, so people find an island by its neighbours and its shape, not by a fixed point in the sea. Links to an island have to name it, not its position.
- The timeline has to place the whole garden first and then hide what came later, or show the drift on purpose.
- **Changing any of these numbers moves the mushrooms in every garden.** After the first release that needs a good reason and a line in the release notes.

## What would change our mind

- People lose their way because islands drift.
- People notice mushrooms moving on an island in everyday use.
- Working out the places takes noticeable time on a phone. An island with 5,000 events takes about 0.2 seconds on a laptop.
