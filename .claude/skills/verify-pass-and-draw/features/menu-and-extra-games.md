# Picking a game, amounts, and the menu

After the lobby and after every result the screen is a list of all twenty games. 換遊戲 opens the same list during a game. Played games turn grey but can be picked again. The ≡ button invites or removes friends and holds the amounts and switches.

## Sub-features

- `pick`, `back`, `games` list, `lucky` random pick, `menu`, `crew`, `amt`, `folks`, `max`, `mute`, and `marks` during a game and on the result screen.
- The spare rooms play 我從來沒有, 秘密任務, 數七, 不准笑, 五秒三個, 耳機唱歌, 爆氣罐, 盲按碼錶, 反應王, 二十一點, and again 猜歌, 你說我猜, 默契數字, 真心話.

## How to get to it (user POV)

- Tap a game or 隨機選一個, then 開始, or 換一個 to go back to the list.
- Press 換遊戲 during a game.
- Press ≡ on any screen after the lobby.

## Driving it with verify.mjs

`verify.mjs game` plays every spare game in three rooms on 375x580 phones with long names.

- **Pick.** `[data-act=pick][data-v=<type>]`, `[data-act=go]`, play to the result. During a game press `[data-act=games]` first.
- **Amounts.** Each person drinks their marks times the amount they set. A change in the menu reaches the result on every phone, and the amounts are right just after a reload.
- **Change during a game.** Give someone a mark, change game, and start. Everyone must be back to zero. The sheet warns about it when someone has marks.
- **Sound.** `[data-act=mute]` flips the switch, and it stays off after a reload. Nobody listens to the sound itself.
- **不等了.** In a game where everyone answers, `[data-act=force]` shows the answers so far on every phone.
- **Grey and random.** Played games have class `used`. `[data-act=lucky]` must give one that is not grey.
- **Secrets.** In 你說我猜 and 猜歌 only the performer's phone has `#hold`. In 耳機唱歌 the picker and the singer have it, the guesser does not.
- **默契數字.** Each phone holds one number. `[data-act=reveal]` shows all of them, then `[data-act=loser]` toggles who drinks.
- **爆氣罐.** Only the player whose turn it is can open a can. The others can press `[data-act=skipcan]` if that player is away.
- **Counts.** `[data-act=marks]` opens every player's count during any game. `[data-act=plus]` and `[data-act=minus]` change it, and open sheets on other phones follow.
- **Proof.** `game-menu*`, `game-x-*`, `game-c-amount`, `game-c-lucky`, `game-c-force*`.

## Gotchas

- The 換遊戲 button is not on the result screen. People on 無酒精 are listed with 無酒精 and do not add to the total on the end screen.
- A loss plays `#fx` on every phone for about two seconds; it never blocks taps. `#fx.big` means the loss was multiplied.
- A loss adds 1 to `S.max` marks at random. The default is 不加倍; the random settings are in the ≡ menu.
- Animations never block taps. Wait for finite animations to end before a screenshot.
- Picking a game while someone else presses start is a race. Wait for the pick to arrive.
