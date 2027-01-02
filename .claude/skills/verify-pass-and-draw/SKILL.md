---
name: verify-pass-and-draw
description: Verifies the 路過就抽 phone party game (game/index.html) by playing real rooms on four simulated phones. Use after changing it, before publishing, or when asked to 驗收, check the screens, or confirm the live site works.
---

# Verify 路過就抽

The product is a phone game: one static `game/index.html`, rooms over a public MQTT relay, published at `https://chrouos.github.io/pass-and-draw/`. The repo also keeps the slide deck of the 2026-12-31 party, which is not published.

Run everything from the repo root.

## Launch

No server to keep alive. Each run starts its own static server on a free port and its own headless Chrome. Only `deck` runs `pnpm build`.

```
node .claude/skills/verify-pass-and-draw/scripts/verify.mjs all          # this checkout, about 80 s
node .claude/skills/verify-pass-and-draw/scripts/verify.mjs all --live   # the published site
```

`all` and `game` are the same: every room, at the same time. `deck` captures the old slides; do not start a second run beside it. A failed room prints the full Playwright log; read that before blaming load. The first run installs `playwright-core` in the system temp folder, never in this repo. Set `CHROME` if Google Chrome is not in `/Applications`.

The user's own dev server on port 5173 is not involved. Do not stop it.

## Doctor

```
node .claude/skills/verify-pass-and-draw/scripts/verify.mjs doctor
```

Read-only. Checks the files, Chrome, and the room relay, and says whether the published game equals this checkout. If the relay is unreachable, stop: no room can be tested on that network.

## Drive

Every step taps real buttons through `[data-act=...]`, the game's stable handles. The script reads game state only to know when phones have caught up. Recipes per feature are in [features/README.md](features/README.md).

## Evidence

`node_modules/.verify/<time>/` (`-live` suffix for the published site): `game-*.png`, `deck-*.png`, `sheet-*.png` (all of them tiled and labelled), `report.txt`. Git ignores it and nothing deletes it.

A pass needs both halves:

1. The script exits 0. It fails on script errors, phones that disagree, readable secrets, sideways scroll, cut-off content, overlaps, and buttons under 44 px.
2. You look at the screenshots. The script cannot judge wording, crowding, or taste. Read every `sheet-*.png`, then open the single file for anything that looks off.

Report a check that did not run as not run.

## Cleanup

Automatic. The script closes its own browser and servers and clears its rooms from the relay, also after a failure. Evidence stays.

## Limits

- Chrome with a phone viewport is not iPhone Safari. A real-phone check stays unverified until a person does it.
- The game lists three relays. Networks that allow only port 443 reach just `public.cloud.shiftr.io`, so the two backups may be untested.
