// Headless verification for BotArena.
// Extracts the exact simulation core shipped inside index.html and tests:
// determinism, seed sensitivity, replay (seed + input log) hash equality,
// strategy effects, and round settlement. Run: node test.mjs
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const here = dirname(fileURLToPath(import.meta.url));
const html = readFileSync(join(here, "index.html"), "utf8");
const start = html.indexOf("/* ================= SIM CORE START =================");
const end = html.indexOf("/* ================= SIM CORE END ================= */");
if (start < 0 || end < 0) { console.error("FAIL: sim core markers not found"); process.exit(1); }
const core = html.slice(start, end);
const api = new Function(core + `
  return { createSim, stepSim, applyEvent, hashState, runReplay, nextRound, PRESETS, ROUND_TICKS };
`)();
const { createSim, stepSim, applyEvent, hashState, runReplay, PRESETS, ROUND_TICKS } = api;

let passed = 0, failed = 0;
function check(name, cond, detail = "") {
  if (cond) { passed++; console.log("PASS  " + name + (detail ? "  (" + detail + ")" : "")); }
  else { failed++; console.log("FAIL  " + name + (detail ? "  (" + detail + ")" : "")); }
}
function run(seed, strategies, ticks) {
  const s = createSim(seed, strategies);
  for (let t = 0; t < ticks; t++) stepSim(s);
  return s;
}
const S = [PRESETS.Balanced, PRESETS.Kiter];

// 1. Determinism: same seed + strategies => identical hash after 3600 ticks.
const a = run(20261228, S, 3600), b = run(20261228, S, 3600);
check("determinism: same seed/strategies => same hash",
      hashState(a) === hashState(b), hashState(a));

// 2. Seed sensitivity: different seed => different hash.
const c = run(42, S, 3600);
check("seed sensitivity: different seed => different hash",
      hashState(c) !== hashState(a), hashState(c));

// 3. Replay: live run with mid-match input events, then re-simulate from
//    seed + input log only; final hashes must match exactly.
const live = createSim(777, [{ ...PRESETS.Brawler }, { ...PRESETS.Sniper }]);
const events = [
  { tick: 600,  type: "strategy", bot: 0, params: { ...PRESETS.Berserker } },
  { tick: 900,  type: "pause" },
  { tick: 901,  type: "resume" },
  { tick: 1200, type: "speed", value: 2 },
  { tick: 1800, type: "strategy", bot: 1, params: { ...PRESETS.Kiter } },
];
let ei = 0;
while (live.tick < 4200) {
  while (ei < events.length && events[ei].tick <= live.tick) applyEvent(live, events[ei++]);
  stepSim(live);
}
const replay = {
  app: "BotArena", version: 1, seed: 777,
  initialStrategies: [{ ...PRESETS.Brawler }, { ...PRESETS.Sniper }],
  events, finalTick: live.tick, finalHash: hashState(live),
};
const verified = runReplay(JSON.parse(JSON.stringify(replay)));
check("replay: seed + input log reproduces final hash",
      hashState(verified) === replay.finalHash, replay.finalHash);

// 4. Tampered replay must NOT verify (hash check actually catches changes).
const tampered = JSON.parse(JSON.stringify(replay));
tampered.events[0].params.aggression = 0.1;
check("replay: tampered input log fails verification",
      hashState(runReplay(tampered)) !== replay.finalHash);

// 5. Strategy matters: same seed, different matchups => different outcomes.
const m1 = run(99, [PRESETS.Brawler, PRESETS.Brawler], 3600);
const m2 = run(99, [PRESETS.Sniper, PRESETS.Sniper], 3600);
check("strategies change the fight", hashState(m1) !== hashState(m2),
      "brawler hp " + m1.bots.map(x => Math.ceil(x.hp)).join("/") +
      " vs sniper hp " + m2.bots.map(x => Math.ceil(x.hp)).join("/"));

// 6. Settlement: a round always ends (KO or timer) with a result and tally.
const s6 = createSim(20261228, S);
let guard = 0;
while (!s6.finished && guard <= ROUND_TICKS + 5) { stepSim(s6); guard++; }
check("settlement: round finishes with win/draw tally",
      s6.finished && (s6.wins[0] + s6.wins[1] + s6.draws) === 1,
      "result=" + s6.result + " after " + s6.roundTick + " ticks, hp " +
      s6.bots.map(x => Math.ceil(x.hp)).join("/"));

// 7. Bots actually fight: damage is dealt within one round.
check("combat: damage dealt in a round",
      s6.bots[0].hp < 100 || s6.bots[1].hp < 100);

// 8. Multi-round replay including nextRound events.
const live2 = createSim(31337, S);
const ev2 = [{ tick: 2000, type: "nextRound" },
             { tick: 2600, type: "strategy", bot: 1, params: { ...PRESETS.Brawler } }];
let ej = 0;
while (live2.tick < 5000) {
  while (ej < ev2.length && ev2[ej].tick <= live2.tick) applyEvent(live2, ev2[ej++]);
  stepSim(live2);
}
const replay2 = { app: "BotArena", version: 1, seed: 31337,
                  initialStrategies: S.map(s => ({ ...s })), events: ev2,
                  finalTick: live2.tick, finalHash: hashState(live2) };
check("replay: multi-round with nextRound event reproduces hash",
      hashState(runReplay(replay2)) === replay2.finalHash,
      "round " + live2.round + ", wins " + live2.wins.join("-") + ", draws " + live2.draws);

// 9. Hash format: 16 hex chars.
check("hash format: 16 hex chars", /^[0-9a-f]{16}$/.test(hashState(a)));

console.log("\n" + passed + " passed, " + failed + " failed");
process.exit(failed ? 1 : 0);
