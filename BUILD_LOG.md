# Build log

- Rebuilt from the bounty brief after the first prototype (a shooter arena)
  was found not to match it: the brief is sealed-bid delivery-order duels.
- Engine: 30 seeded orders (size 1–5, ceiling 8–28, cost 3/unit), two legs
  with seats swapped, fixed Seat-1 tie priority, capacity 24 reset per leg,
  profit = bid − cost, mulberry32 determinism, 12-hex duel-log hash.
- Five deterministic bots (Sprint, Marge, Taktik, Zufall-fix, Ledger), each
  with a v2 tweak; strategies tuned against the round-robin so no bot is
  winless or unbeaten (base seed 777: Marge 81W, Ledger 75W, Zufall-fix 31W,
  Taktik 27W, Sprint 24W over 96 duels each).
- Screens: Arena (play/pause/step), Replay (seed + hash in large type, why
  each order was won), Leaderboard, Version comparison, Developer (bot
  interface, custom-bot tester, log export/import verified by re-simulation).
- Verified: `node test.mjs` 10/10; screenshots rendered in real Chrome at
  1280×800 (cover = live duel at 67–67, replay seed/hash readable);
  `MAKEFUN_OUTPUT_DIR=out node main.ts` writes game/, screenshots/ and a
  644 KB dossier.json; kit `check` passes everything except transcripts,
  which are bundled by the top-level session after subagents finish.
