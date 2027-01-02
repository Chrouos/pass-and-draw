# Rooms

Friends join one room from their own phones, or share a single phone.

## Sub-features

- `create`, `join`, `wrong-code`, `empty-name`, `rejoin` after a reload, `solo` for one phone.
- `share` the link, `remove` a friend, `amt` for how much one loss is, `leave`.

## How to get to it (user POV)

- Open the game, type a name, press 我來開房間, or type a 4-character code and press 進房間.
- Open a shared `#r=CODE` link. The code is filled in.
- Press 只有一支手機，輪流看.
- In the lobby: 把房間傳給大家, 無酒精 / 半口 / 一口 / 兩口 for yourself, or a friend's face twice to remove them. After the lobby the same is under ≡, then 邀請或移除朋友.
- Press ≡, then 離開房間 twice.

## Driving it with verify.mjs

`verify.mjs game` runs all of these.

- **Create and join.** `#name`, `[data-act=create]`, read `.code`, open `/#r=<code>` on three more phones, press `form button`. Each lobby lists four faces.
- **Rejoin.** Reload one phone on the result screen. It returns to that screen.
- **Mistakes.** Create without a name, then join `ZZ99`. `#toast` explains each.
- **Solo.** `[data-act=solo]`, add 12 names, play one leg.
- **Share.** `[data-act=share]` hands a link to the system share sheet. The script replaces only that sheet, then a new phone joins with the link.
- **Remove.** Close a phone, tap its face `[data-act=kick]` twice on another. One tap only warns. Every phone drops it.
- **Amounts.** `[data-act=amt][data-v=0|0.5|1|2]` shows a badge on every phone. With one phone, tap a face `[data-act=who]` to set that person's amount or `[data-act=del]` to remove them.
- **Leave.** `[data-act=leave]` twice returns to the home screen, and the others see one person fewer.
- **Proof.** `game-01-home`, `game-02-lobby`, `game-e-*`, `game-c-soft*`, `game-c-kick-confirm`, `game-c-solo-soft`.

## Gotchas

- The lobby and the invite sheet show a QR code of the room link. It holds at most 53 characters, so it is missing when the page is served from a longer address.
- Removing is for a phone that is gone. A phone that is still open puts itself back in the list.
- Without a share sheet the button copies the link instead. The script does not test that, because it would overwrite the user's clipboard.
- Three people minimum. 出發 is disabled below that.
- Rooms use a live public relay, so a failure may be the network. Run `doctor`.
- Old rooms stop working when the salt in `Room.make` changes.
