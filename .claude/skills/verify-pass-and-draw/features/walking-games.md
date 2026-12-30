# Playing while walking

Each of the ten legs has a game that runs until the group reaches the store. There the people who lost most drink.

## Sub-features

- `legs` in the order of `LEVELS`, `secrets`, `undo`, `settle`, `resume`, `end`, `extra` legs after the last store.

## How to get to it (user POV)

- 出發 in the lobby, then 邊走邊玩. Press 走到店了，結算 at the store and 喝了，走去下一家 after.

## Driving it with verify.mjs

`verify.mjs game` plays all ten legs, with a different phone pressing each step. One room plays legs 1 to 5; a second skips ahead with the menu and plays 6 to 10.

- **Secrets.** Hold `#hold`. In 禁語 a player's own word must be missing. In 誰是臥底 exactly one phone has a different word. Releasing hides it.
- **Catch and undo.** Tap a face or `[data-act=did]`, then `[data-act=undo]`. The badge goes down.
- **熟不熟.** One player answers about another, who judges. `[data-act=knew]`, `[data-act=dunno]`, and `[data-act=other]` to skip. The two names must differ.
- **Pointing.** In 誰最可能 everyone points in person and one phone taps `[data-act=point]`; that marks and moves on. In 誰是臥底 one tap on `[data-act=accuse]` settles it, and a wrong one can be undone. There are no turn buttons.
- **Out loud.** In 心有靈犀 people say which side they pick, in 我從來沒有 they raise hands, and any phone taps the losers with `[data-act=tag]`.
- **被抓包 and 再來一場.** In 秘密任務 `[data-act=busted]` marks the player who pressed it. After 誰是臥底 ends, `[data-act=respy]` deals new words.
- **Extra leg.** On the end screen `[data-act=extra]` opens 加時賽 1 on every phone.
- **Design rule.** Everyone is standing together. A phone only deals questions and secrets, times things, and records who drinks. Do not add buttons for what people can say or point at.
- **Settle.** `[data-act=finish]`. Every phone lists the same drinkers. `[data-act=resume]` goes back to the game.
- **Proof.** `game-03` to `game-12`, `game-99-end`, `game-c-busted`, `game-c-respy`, `game-c-extra`.

## Gotchas

- With one phone, 禁語, 秘密任務, 誰是臥底 and 默契數字 first pass the phone round: `手機給 <name>`, `#hold`, `[data-act=passed]`. After a catch, `#hold` shows only the caught player's new item.
- No game repeats on the route. 秘密任務, 數七 and 不准笑 are only in the 換遊戲 list. In 猜歌 and 你說我猜 the performer presses `[data-act=start]`; only then does their phone have `#hold`, and every phone counts down 30 seconds in `#left`. In 猜歌 the secret is a song and an unrelated made-up line to sing to its tune. Time running out only alerts; people still press who won.
- Two people acting at the same moment is legitimate. One change may be replayed on top of the other.
