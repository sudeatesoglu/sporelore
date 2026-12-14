# Performance

The garden has to stay smooth on a phone, also for an account with thousands of events. This page says what one picture may cost, how the garden keeps to that, and how it is checked.

## The budget

For a made-up garden of 6,000 events, on a phone screen (390 × 844) and a laptop screen (1440 × 900), at every distance:

| | Triangles | Draw calls |
|---|---|---|
| The picture | under 1,500,000 | under 80 |
| The shadows, when they are drawn again | under 1,500,000 | under 80 |

Before this budget, the same garden took about 17 million triangles for the picture alone.

`packages/garden/src/budget/budget.test.ts` checks it in CI. It builds the garden without a graphics card and counts what the renderer would draw (`cost.ts`), at the distances where each level of detail costs the most: the whole garden, and just where the middle and the close levels begin.

## How the garden keeps to it

- **Levels of detail.** Every mushroom and plant is cut into triangles three times: finely for a close look, more coarsely for the middle distance, and very coarsely for far away (`scene/detail.ts`). The camera has no perspective, so every mushroom on the screen is the same size, and one level is drawn for all of them at once. Parts too small to see from far away, such as the gills under a small cap, or grass, are left out at that distance.
- **Only what is in sight.** Copies are sorted into tiles of 4 × 4 units (`scene/crowd.ts`). Only the tiles in the picture are handed to the graphics card. When the same tiles stay in sight, nothing new is sent.
- **Shadows from simple shapes.** The sun draws the whole garden, also what is out of the picture, so it gets simple shapes on a layer of their own. In a large garden, each pixel of the shadow covers more ground, and the simplest shapes are enough.
- **Draw only after a change.** By day, a garden that nobody touches draws nothing and uses no processor time. At night the fireflies move, so it draws up to 30 pictures a second, unless the visitor asked for less motion. While the garden grows, shadows are drawn again only a few times a second.

## Measure it yourself

```sh
pnpm sample 6000                          # writes apps/web/public/sample.local.json
VITE_GARDEN=sample.local.json pnpm dev
```

To open it on a phone in the same Wi-Fi network, add `--host` (`pnpm dev --host`) and open the address Vite prints under "Network". Anyone in that network can then open the page, so stop the server afterwards.

In Chrome's developer tools, the Performance panel shows the time for each picture, and "Rendering → Frame rendering stats" shows the frame rate while you move the garden.
