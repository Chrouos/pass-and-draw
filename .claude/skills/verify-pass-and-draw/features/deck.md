# Slide deck

An animated deck with the plan, two maps, a QR code, one page per leg, and a countdown.

## Sub-features

- `pages`, `match` with the game, `maps`, `finale`.

## How to get to it (user POV)

- Open `/s/nye-drink-run`, press `F`, and use the arrow keys.

## Driving it with verify.mjs

- **Pages.** `verify.mjs deck` opens every page full screen, waits for its animation, and captures it.
- **Match.** It compares each leg page's store, game, and distance with `STOPS`, `LEVELS`, and `GAP` in the game.
- **Proof.** `deck-01` to the last page.

## Gotchas

- The page count comes from `LAST` in `index.tsx`.
- Animated pages loop, so a stamp may be mid-motion in a capture.
- The Google Maps links are not opened by the script. After a route change, open them and compare the stops and distance.
- `.github/build-site.sh` builds the published deck with the base path `/pass-and-draw/deck/`. The repo config has no base path.
