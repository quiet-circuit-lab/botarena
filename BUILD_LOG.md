# BUILD_LOG — BotArena

Local build record for the make.fun bounty
"Build BotArena: a replayable duel arena for autonomous bots"
(https://make.fun/bounty/u-freigeist-build-botarena-a-replayable-duel-arena-99ce2e6b).
Built locally only: no registration, login, submission, wallet, or payment.
This log records decisions and verification; it is not a session transcript.

## Key decisions

1. **Single-file `index.html`, zero dependencies.** A judge can open it
   directly; nothing to install, no network calls, no paid services.
2. **Sim core isolated between `SIM CORE` markers.** Pure deterministic
   code: fixed 60 Hz timestep, mulberry32 PRNG with state inside the sim,
   no `Date` / `Math.random` / DOM. `test.mjs` extracts this exact code
   from the shipped HTML, so tests can never drift from the game.
3. **Replay = seed + initial strategies + tick-stamped input log.**
   Strategy changes and next-round affect the sim and are applied at
   their tick during re-simulation; pause/resume/speed are logged too
   (presentation-only) so the log is a faithful record of the session.
   Verification compares a dual-lane FNV-1a hash over quantized state.
4. **Readable heuristic AI over black-box AI.** Aggression, keep-range,
   evasion and accuracy map to predictable behaviors (advance speed,
   preferred distance, dodge/dash strength, shot spread), so a judge can
   move a slider and see the effect. Presets: Balanced, Brawler, Sniper,
   Kiter, Berserker.
5. **Settlement is unambiguous.** KO, or 90 s timeout decided by HP;
   equal HP (or double KO) is a draw. Wins/draws persist across rounds;
   each round re-seeds the PRNG from `seed XOR round` so rounds differ
   but stay reproducible.
6. **English UI and README** for overseas judging; hash and replay badge
   are visible without opening dev tools.

## Verification (2026-12-23)

- `node test.mjs` → **9 passed, 0 failed**:
  determinism (hash `6c921f9340c396f3` after 3600 ticks), seed
  sensitivity, replay hash equality (`6aa8d319b6b586fd`), tampered-log
  rejection, strategy effects (Brawler mirror ends 30/0 HP vs Sniper
  mirror 58/44), settlement (round ends at tick 1990, result recorded),
  combat damage, multi-round replay with nextRound events, hash format.
- **UI smoke test** (headless DOM stub driving the real page script,
  since no browser binary is available in this environment): 180 frames
  advanced the sim to tick 179 with a valid HUD hash; pause froze the
  tick; single-step advanced exactly 1 tick; export produced a replay
  JSON; import showed `✓ replay verified`; next-round and reset worked.
- Not done: real-browser screenshot (no Chromium/Firefox in the build
  environment). Layout is plain CSS grid + canvas; risk is low but a
  human should eyeball it once before any submission.

## Known limits

- Replay transfer is copy/paste JSON, no file download/upload.
- Hash is an equality check, not a cryptographic signature.
- Round length is fixed at 90 s; arena layout is fixed (5 obstacles).
