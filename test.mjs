// BotArena verification: extracts the exact sim core shipped in game/index.html
// (between the SIM CORE markers) and checks the sealed-bid rules end to end.
import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';

const html = readFileSync(new URL('./game/index.html', import.meta.url), 'utf8');
const start = html.indexOf('/*SIM CORE START*/');
const end = html.indexOf('/*SIM CORE END*/');
assert.ok(start >= 0 && end > start, 'sim core markers present');
const core = html.slice(start, end);
const api = new Function(core + `
  return { createSeededOrders, isValidBid, bidRejectionReason, BUILT_IN_BOTS,
           runSealedBidDuel, exportDuelLog, importDuelLog,
           computeLeaderboard, compareBotVersions };`)();

let passed = 0;
function check(name, fn) { fn(); passed++; console.log('ok -', name); }

check('orders: 30 per leg, size 1-5, ceiling 8-28, cost 3/unit', () => {
  for (const seed of [1, 42, 20261228, 987654]) {
    const orders = api.createSeededOrders(seed);
    assert.equal(orders.length, 30);
    for (const o of orders) {
      assert.ok(o.size >= 1 && o.size <= 5);
      assert.ok(o.ceiling >= 8 && o.ceiling <= 28);
      assert.equal(o.cost, o.size * 3);
    }
  }
});

check('determinism: same seed + bots => identical log and hash', () => {
  const d1 = api.runSealedBidDuel(20261228, 'sprint', 'taktik');
  const d2 = api.runSealedBidDuel(20261228, 'sprint', 'taktik');
  assert.equal(d1.hash, d2.hash);
  assert.deepEqual(d1.steps, d2.steps);
  assert.match(d1.hash, /^[0-9a-f]{12}$/);
});

check('seed sensitivity: different seed => different orders', () => {
  assert.notDeepEqual(api.createSeededOrders(1), api.createSeededOrders(2));
});

check('bid validity boundaries', () => {
  const order = { size: 2, ceiling: 14, cost: 6 };
  assert.equal(api.isValidBid(6, order, 24), false, 'bid == cost is invalid');
  assert.equal(api.isValidBid(7, order, 24), true);
  assert.equal(api.isValidBid(14, order, 24), true, 'bid == ceiling is valid');
  assert.equal(api.isValidBid(15, order, 24), false);
  assert.equal(api.isValidBid(7.5, order, 24), false, 'non-integer invalid');
  assert.equal(api.isValidBid(7, order, 1), false, 'capacity too small');
  assert.equal(api.isValidBid(null, order, 24), false, 'pass is not a bid');
});

check('duel structure: 60 steps, seats swap, capacity resets, scores add up', () => {
  const d = api.runSealedBidDuel(777, 'marge', 'ledger');
  assert.equal(d.steps.length, 60);
  assert.ok(d.steps.slice(0, 30).every((s) => s.leg === 0 && s.seat1 === 'A'));
  assert.ok(d.steps.slice(30).every((s) => s.leg === 1 && s.seat1 === 'B'));
  assert.deepEqual(
    d.steps.slice(0, 30).map((s) => s.orderIndex),
    d.steps.slice(30).map((s) => s.orderIndex), 'same order sequence both legs');
  for (const s of d.steps) {
    assert.ok(s.capacityA >= 0 && s.capacityA <= 24);
    assert.ok(s.capacityB >= 0 && s.capacityB <= 24);
    if (s.winner) assert.equal(s.profit, (s.winner === 'A' ? s.bidA : s.bidB) - s.cost);
  }
  const sumA = d.steps.filter((s) => s.winner === 'A').reduce((n, s) => n + s.profit, 0);
  const sumB = d.steps.filter((s) => s.winner === 'B').reduce((n, s) => n + s.profit, 0);
  assert.equal(d.totals.A, sumA);
  assert.equal(d.totals.B, sumB);
  assert.equal(d.winner, d.totals.A > d.totals.B ? 'A' : d.totals.B > d.totals.A ? 'B' : 'draw');
});

check('lowest valid bid wins; ties go to Seat 1 in each leg', () => {
  // Sprint vs Sprint mirrors bids, so every contested order is a tie:
  // leg 1 ties go to A (Seat 1), leg 2 ties go to B (Seat 1 after swap).
  const d = api.runSealedBidDuel(20261228, 'sprint', 'sprint');
  for (const s of d.steps) {
    if (s.validA && s.validB && s.bidA === s.bidB) {
      assert.equal(s.winner, s.leg === 0 ? 'A' : 'B');
      assert.match(s.reason, /seat priority/);
    }
    if (s.validA && s.validB && s.bidA !== s.bidB) {
      assert.equal(s.winner, s.bidA < s.bidB ? 'A' : 'B');
    }
  }
  assert.ok(d.wins.A > 0 && d.wins.B > 0, 'both bots win their priority leg ties');
});

check('every built-in bot only bids legally or passes', () => {
  for (const bot of api.BUILT_IN_BOTS) {
    const d = api.runSealedBidDuel(31337, bot.id, 'taktik');
    for (const s of d.steps) {
      if (s.bidA !== null) assert.ok(s.validA, bot.id + ' bid ' + s.bidA + ' must be valid');
    }
  }
});

check('export/import round-trip verifies; tampered log rejected', () => {
  const d = api.runSealedBidDuel(4242, 'zufall', 'ledger');
  const back = api.importDuelLog(api.exportDuelLog(d));
  assert.equal(back.hash, d.hash);
  const tampered = JSON.parse(api.exportDuelLog(d));
  tampered.totals.A += 100;
  tampered.hash = '000000000000';
  assert.throws(() => api.importDuelLog(JSON.stringify(tampered)), /hash mismatch/);
});

check('leaderboard: round-robin accounting is consistent', () => {
  const { rows, duels } = api.computeLeaderboard(777, 6);
  assert.equal(rows.length, api.BUILT_IN_BOTS.length);
  assert.equal(duels, 10 * 6 * 2);
  for (const r of rows) {
    assert.equal(r.played, 4 * 6 * 2);
    assert.equal(r.won + r.drawn + r.lost, r.played);
    assert.equal(r.points, r.won * 3 + r.drawn);
  }
  const totalPoints = rows.reduce((n, r) => n + r.points, 0);
  const decisive = rows.reduce((n, r) => n + r.won, 0);
  const draws = rows.reduce((n, r) => n + r.drawn, 0) / 2;
  assert.equal(totalPoints, decisive * 3 + draws * 2);
  for (let i = 1; i < rows.length; i++) assert.ok(rows[i - 1].points >= rows[i].points);
});

check('version comparison: same opponents/seeds, changed orders listed', () => {
  const cmp = api.compareBotVersions('taktik', 4242, 16);
  assert.equal(cmp.opponents.length, 3);
  assert.equal(cmp.summary[1].duels, 48);
  assert.equal(cmp.summary[2].duels, 48);
  assert.ok(cmp.changedOrders.length > 0, 'v2 tweak changes some orders');
  for (const c of cmp.changedOrders) {
    assert.ok(c.outV1 !== c.outV2 || c.bidV1 !== c.bidV2);
  }
});

console.log(`\n${passed} passed, 0 failed`);
