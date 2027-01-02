# Feature map

Run `verify.mjs doctor` first. Every recipe starts from a new room, so runs do not share state.

- Handles: `[data-act=name]` on every button. `#name`, `#code`, `#who` are the inputs. `#hold` is the hold-to-peek secret.
- After a tap, wait until `S.v` rises on every phone, then check the screen.
- Never call `act()` to make progress. It skips the button the user presses.
- Proof is a screenshot of the action's result plus the same result on the other phones.

| Feature | File |
| --- | --- |
| Rooms, rejoin, one-phone mode | [rooms.md](rooms.md) |
| Playing a game, settling, ending | [playing.md](playing.md) |
| Picking a game, amounts, the menu | [menu-and-extra-games.md](menu-and-extra-games.md) |
| Slide deck | [deck.md](deck.md) |
