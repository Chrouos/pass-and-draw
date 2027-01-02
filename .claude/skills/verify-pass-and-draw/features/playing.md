# Playing a game

Most games run until someone presses 玩夠了，結算. A few end after one or three rounds. The result says how much each person drinks.

## Sub-features

- `secrets`, `undo`, `settle`, `resume`, `next`, `end`, `extra` to go on after the end.

## How to get to it (user POV)

- 開始 in the lobby, pick a game, 開始. Press 玩夠了，結算, then 選下一個遊戲. 今天玩到這 is on the list of games after the first one.

## Driving it with verify.mjs

`verify.mjs game` plays the ten games in `ORDER`, with a different phone pressing each step, five in each of two rooms. In both rooms people drink different amounts.

- **Secrets.** Hold `#hold`. In 禁語 a player's own word must be missing. In 誰是臥底 exactly one phone has a different word. Releasing hides it.
- **Catch and undo.** Tap a face or `[data-act=did]`, then `[data-act=undo]`. The badge goes down.
- **熟不熟.** One player answers about another, who judges. `[data-act=knew]`, `[data-act=dunno]`, and `[data-act=other]` to skip. The two names must differ.
- **Pointing.** In 誰最可能 everyone points in person and one phone taps `[data-act=point]`; that marks and moves on. In 誰是臥底 one tap on `[data-act=accuse]` settles it, and a wrong one can be undone. There are no turn buttons.
- **Out loud.** In 心有靈犀 people say which side they pick, in 我從來沒有 they raise hands, and any phone taps the losers with `[data-act=tag]`.
- **被抓包 and 再來一場.** In 秘密任務 `[data-act=busted]` marks the player who pressed it. After 誰是臥底 ends, `[data-act=respy]` deals new words.
- **End.** `[data-act=end]` shows what each person drank; it must equal the sum of the results. `[data-act=extra]` returns to the list.
- **Design rule.** Everyone is standing together. A phone only deals questions and secrets, times things, and records who drinks. Do not add buttons for what people can say or point at.
- **Settle.** `[data-act=finish]`. Every phone lists the same drinkers. `[data-act=resume]` goes back to the game.
- **Proof.** `game-03` to `game-12`, `game-99-end`, `game-c-busted`, `game-c-respy`.

## Gotchas

- With one phone, 禁語, 秘密任務, 誰是臥底 and 默契數字 first pass the phone round: `手機給 <name>`, `#hold`, `[data-act=passed]`. After a catch, `#hold` shows only the caught player's new item.
- In 猜歌 and 你說我猜 the performer presses `[data-act=start]`; only then does their phone have `#hold`, and every phone counts down 30 seconds in `#left`. In 猜歌 the secret is a song and an unrelated made-up line to sing to its tune. Time running out only alerts; people still press who won.
- Two people acting at the same moment is legitimate. One change may be replayed on top of the other.
