# Rooms

Friends join one room from their own phones, or share a single phone.

## Sub-features

- `create`, `join`, `wrong-code`, `empty-name`, `rejoin` after a reload, `solo` for one phone.

## How to get to it (user POV)

- Open the game, type a name, press 我來開房間, or type a 4-character code and press 進房間.
- Open a shared `#r=CODE` link. The code is filled in.
- Press 只有一支手機，輪流看.

## Driving it with verify.mjs

`verify.mjs game` runs all of these.

- **Create and join.** `#name`, `[data-act=create]`, read `.code`, open `/#r=<code>` on three more phones, press `form button`. Each lobby lists four faces.
- **Rejoin.** Reload one phone on the result screen. It returns to that screen.
- **Mistakes.** Create without a name, then join `ZZ99`. `#toast` explains each.
- **Solo.** `[data-act=solo]`, add 12 names, play one leg.
- **Proof.** `game-01-home`, `game-02-lobby`, `game-e-*`.

## Gotchas

- The lobby and the invite sheet show a QR code of the room link. It holds at most 53 characters, so it is missing when the page is served from a longer address.

- Three people minimum. 出發 is disabled below that.
- Rooms use a live public relay, so a failure may be the network. Run `doctor`.
- Old rooms stop working when the salt in `Room.make` changes.
