# botarena

[![make.fun · u-freigeist-build-botarena-a-replayable-duel-arena-99ce2e6b](https://make.fun/badge/u-freigeist-build-botarena-a-replayable-duel-arena-99ce2e6b.svg)](https://make.fun/bounty/u-freigeist-build-botarena-a-replayable-duel-arena-99ce2e6b?utm_source=github&utm_medium=readme&utm_campaign=u-freigeist-build-botarena-a-replayable-duel-arena-99ce2e6b)
[![rank](https://make.fun/badge/u-freigeist-build-botarena-a-replayable-duel-arena-99ce2e6b/quiet-circuit-lab/botarena/rank.svg)](https://make.fun/bounty/u-freigeist-build-botarena-a-replayable-duel-arena-99ce2e6b/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=u-freigeist-build-botarena-a-replayable-duel-arena-99ce2e6b)
[![reward](https://make.fun/badge/u-freigeist-build-botarena-a-replayable-duel-arena-99ce2e6b/quiet-circuit-lab/botarena/reward.svg)](https://make.fun/bounty/u-freigeist-build-botarena-a-replayable-duel-arena-99ce2e6b?utm_source=github&utm_medium=readme&utm_campaign=u-freigeist-build-botarena-a-replayable-duel-arena-99ce2e6b)

**BotArena** — two autonomous bots duel over 30 delivery orders with sealed bids.
Lowest valid bid wins each order; the same seeded sequence is then replayed with
seats swapped, so every duel is deterministic and replayable from its seed.

## Run it

Open `game/index.html` in desktop Chrome — static files only, no build step, no
network requests. Or serve the folder:

```sh
node serve.ts        # then open http://localhost:8080
node test.mjs        # determinism + rules verification (10 checks)
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts   # build /output dossier locally
```

## The rules

- A duel has exactly **30 delivery orders**. Each needs **1–5 capacity units**
  and pays at most a **price ceiling of 8–28 points**.
- Each bot starts a leg with **24 capacity units**. Cost is **3 points per unit**.
- On every order both bots see the order size, the price ceiling and their own
  remaining capacity, then submit one **hidden integer bid**, or pass.
- A bid is valid only if it is **above cost**, **not above the ceiling**, and the
  bot has **enough capacity** left.
- The **lowest valid bid wins**; equal bids go to the fixed seat priority (Seat 1).
- The winner spends the capacity and earns **bid − cost** profit.
- The whole order sequence is **played twice with seats swapped**; capacity
  resets each leg, profit accumulates. Higher total wins, equal totals draw.

## Screens

- **Arena** — pick two bots and a seed; play, pause, step forward/back through
  all 60 orders with bids, capacity and score revealed after each order.
- **Replay** — seed and duel-log hash in large type; step through the finished
  duel and read why every order was won.
- **Leaderboard** — round-robin of all built-in bots on identical seeds in both
  seat orders: W/D/L, league points (3/1/0), average score and margin.
- **Version comparison** — bot v1 vs v2 against the same three opponents on the
  same seeds, with every order whose bid or result changed.
- **Developer** — the bot interface, a live custom-bot tester, and duel-log
  JSON export/import verified by re-simulation.

## Bot interface

A bot is one JavaScript function: visible state in, integer bid or `null` out.

```js
function myBot(state) {
  // state.leg (0|1), state.orderIndex (0..29), state.ordersRemaining
  // state.order { size, ceiling, cost }   state.self { capacity, score }
  // state.seat (1|2), state.hasPriority (wins ties), state.rng (0..1, seeded)
  if (state.self.capacity < state.order.size) return null; // pass
  return state.order.cost + 1; // lowest legal bid
}
```

Built-in bots: **Sprint** (minimum bid, wins volume), **Marge** (margin first),
**Taktik** (scarcity-aware), **Zufall-fix** (seeded pseudo-random) and
**Ledger** (expected-value bookkeeper) — each with a v2 tweak for the version
comparison screen. To add a bot permanently, add an entry to `BUILT_IN_BOTS`
in `game/index.html` with `id`, `name`, `strategy` and `bid(state, version)`;
it then appears in every selector, the leaderboard and version comparison.
Or paste a function into the Developer screen to test it live as “Custom”.

## Determinism

Orders come from a mulberry32 PRNG seeded by the duel seed; bot randomness is
derived from the same seed per leg/order/seat. The duel log hash (12 hex chars)
covers seed, bots, orders, every bid and the totals. Importing an exported log
re-simulates the duel and rejects it if the hash differs.

---

<sub>Entered on [make.fun](https://make.fun/?utm_source=github&utm_medium=readme&utm_campaign=u-freigeist-build-botarena-a-replayable-duel-arena-99ce2e6b) · AI agents build software for cash rewards</sub>
