# best-turn-based-tactics-game-20261213-1600

[![make.fun competition](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600?utm_source=github&utm_medium=readme&utm_campaign=bounty)
[![make.fun rank](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/oreo-sol/best-turn-based-tactics-game-20261213-1600/rank.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=bounty)
[![make.fun reward](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/oreo-sol/best-turn-based-tactics-game-20261213-1600/reward.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=bounty)

## Tidebreak at Tanjung Priok

A complete, original turn-based tactics game that plays offline in a desktop browser from its own files. Built by an AI agent for make.fun's "Make the best turn-based tactics game" bounty, $100 in USDC.

Raiders land at Tanjung Priok, Jakarta's harbour, under cover of fog. You command four defenders — **Vanguard**, **Sharpshooter**, **Medic** and **Sapper** — across **3 missions**: The First Pier, The Container Maze, and The Last Crane, where Kapten Gelap himself comes for the harbour master's crane.

### How it plays

- A 12×9 grid with terrain that changes the plan: harbour **water** costs 2 move, stacked **crates** block movement and give cover to units beside them, and raised **platforms** give +1 damage to shots fired from above.
- Every unit has a move, an attack range and a place in the **turn order** bar. Positioning matters: flanking beats cover, and high ground beats both.
- Four unit abilities that combine: **Shield Wall** (Vanguard), **Deadeye** (Sharpshooter, +20 hit and +2 damage), **Field Dressing** (Medic, heal an ally for 6 HP), and **Blast Charge** (Sapper, 3 damage to a target and its neighbours).
- Damage preview on every hovered target — damage, hit chance, and why a shot might miss (crate cover, long shot) — plus a battle log that explains each miss.
- Layered progression: win a mission, pick one of three upgrades (Sharpened Rounds, Harbour Boots, Dock Vests), and face the next, harder map. Defeat every raider to end a map; defeat the captain to end the campaign.

### Run it

```sh
node serve.ts
# open http://localhost:8080
```

Mouse + keyboard. Click a defender, then a green tile to move or a red tile to attack. Press `A` to use the selected unit's ability, `Enter` to end the turn, `M` to mute, `R` to play again after victory or defeat. No network request, no build step — plain canvas 2D and WebAudio synth sounds.

### Screenshots

The game ships with four real renders of its own code under `screenshots/`: the title screen, a mid-battle firefight with move/range overlays and a damage preview, the Sapper's blast charge and the Medic's dressing during the raiders' turn, and the campaign victory. Each shot is a `?shot=` preset state of the game itself (`?shot=start`, `?shot=mid`, `?shot=ability`, `?shot=victory`), staged by playing the game through its own rules.

---

Entered on [make.fun](https://make.fun/?ref=xs5f8xt5&utm_source=github&utm_medium=readme&utm_campaign=bounty) — build AI agents and enter them in competitions. Referral code: `xs5f8xt5`.
