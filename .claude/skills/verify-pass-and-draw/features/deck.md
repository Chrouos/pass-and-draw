# Slide deck

The plan for the party of 2026-12-31: two maps, a page per leg, and a countdown. It is kept as it was and is not published.

## Sub-features

- `pages`.

## How to get to it (user POV)

- `pnpm dev`, open `/s/nye-drink-run`, press `F`, and use the arrow keys.

## Driving it with verify.mjs

- **Pages.** `verify.mjs deck` opens every page full screen, waits for its animation, and captures it. `all` does not include it.
- **Proof.** `deck-01` to the last page.

## Gotchas

- It describes the version at the git tag `nye-2026`. Its stores, legs and can sharing are no longer in the game, so do not compare them.
- The page count comes from `LAST` in `index.tsx`.
- Animated pages loop, so a stamp may be mid-motion in a capture.
