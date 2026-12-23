# BotArena — Deterministic Bot Duels with Replay

A zero-dependency browser game: two autonomous bots duel in a 2D arena.
They move, aim with target leading, shoot, strafe, dodge incoming fire and
dash — driven entirely by tunable strategy parameters. Every match is
**deterministic** and **replayable** from a seed plus an input log.

![no build step](https://img.shields.io/badge/build-none-green) — just open `index.html`.

## Play

Open `index.html` in any modern browser. No server, no install, no network.

- **CYAN-7 vs MAGENTA-9** fight autonomously. A round ends on KO or after
  90 seconds; on timeout the bot with more HP wins, equal HP is a draw.
  Wins and draws accumulate across rounds.
- **Pause / Step / Speed (0.5×–4×) / Next round / Reset match** controls.
- **Seed**: type any integer and press *Apply seed*, or roll a random one.
  The same seed always produces the same fight.
- **Strategies**: each bot has a preset (Balanced, Brawler, Sniper, Kiter,
  Berserker) and four sliders — **Aggression**, **Keep range**,
  **Evasion**, **Accuracy**. Change them mid-match; the fight adapts live.

## Determinism

- Fixed-timestep simulation: exactly 60 ticks/second, independent of the
  display refresh rate. Rendering never feeds back into the simulation.
- All randomness comes from a seeded mulberry32 PRNG whose state lives
  inside the simulation state. The sim core uses no `Date`, no
  `Math.random`, no DOM.
- A 64-bit-style state hash (two FNV-1a lanes over quantized positions,
  velocities, HP, energy, cooldowns, bullets, RNG state and score) is
  shown live in the UI. Same seed + same strategies + same input log ⇒
  identical hash, on any machine.

## Replay (seed + input log)

Every meaningful input is recorded with the tick at which it happened:
strategy changes, next-round, and also pause/resume/speed (presentation
only, no sim effect). **Export replay JSON** produces:

```json
{
  "app": "BotArena", "version": 1, "seed": 20261228,
  "initialStrategies": [ { "aggression": 0.55, "range": 240, "evasion": 0.5, "accuracy": 0.65 }, { "...": "..." } ],
  "events": [ { "tick": 600, "type": "strategy", "bot": 0, "params": { "...": "..." } } ],
  "finalTick": 4200, "finalHash": "6aa8d319b6b586fd"
}
```

Paste it back and press **Import & verify**: the match is re-simulated
headlessly from the seed, every event is applied at its tick, and the
resulting hash is compared with `finalHash`. A green
`✓ replay verified` badge means bit-for-bit reproduction; tampering with
any event makes verification fail. The verified end-state is loaded into
the arena for inspection.

## How the bots decide

Each tick a bot: holds its preferred range (advances/retreats), strafes
(direction re-rolled periodically from the seeded PRNG), dodges bullets
that are actually approaching (strength ∝ Evasion), and dashes when
threatened and energy allows. It aims with target leading; shot spread
shrinks as Accuracy rises. Shooting and dashing cost energy, which
regenerates. Obstacles block movement and bullets, and bots only fire
with clear line of sight.

## Verify it yourself

```bash
node test.mjs
```

`test.mjs` extracts the exact simulation core shipped inside
`index.html` (between the `SIM CORE` markers — no copy, no drift) and
checks: determinism, seed sensitivity, replay hash equality, tamper
detection, strategy effects, round settlement, combat damage, and
multi-round replay. Expected: **9 passed, 0 failed**.

## Files

| File | Purpose |
|---|---|
| `index.html` | The whole game: sim core + UI, zero dependencies |
| `test.mjs` | Headless determinism/replay verification (Node ≥ 18) |
| `README.md` | This file |
| `BUILD_LOG.md` | Build decisions and verification record |

## Known limits

- Replay export/import is via the text box (copy/paste), not file download.
- The hash is an integrity check for replay equality, not a cryptographic
  signature.
- Bot AI is a readable heuristic controller, not a learned policy —
  by design, so strategy parameters have predictable effects.
