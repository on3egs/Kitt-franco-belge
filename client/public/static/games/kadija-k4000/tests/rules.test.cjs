const assert = require('assert');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const source = fs.readFileSync(path.join(__dirname, '../js/rules.js'), 'utf8');
const sandbox = { window: { KADIJA: {} }, globalThis: {} };
vm.runInNewContext(source, sandbox, { filename: 'rules.js' });
const rules = sandbox.window.KADIJA.rules;

assert.strictEqual(rules.passLine(1), 6);
assert.strictEqual(rules.passLine(10), 6);
assert.strictEqual(rules.passLine(11), 7);
assert.strictEqual(rules.passLine(12), 7);
assert.strictEqual(rules.passLine(13), 8);
assert.strictEqual(rules.passLine(14), 8);
assert.strictEqual(rules.passLine(15), 9);
assert.strictEqual(rules.passLine(19), 9);
assert.strictEqual(rules.passLine(20), 10);
assert.strictEqual(rules.passLine(30), 10);

const early = rules.shotScore(1, 'slow', 0, 2);
assert.strictEqual(early.base, 500);
assert.strictEqual(early.speedBonus, 250);
assert.strictEqual(early.precisionBonus, 150);
assert.strictEqual(early.total, 900);

const late = rules.shotScore(1, 'slow', 1, 0);
assert.strictEqual(late.total, 500);
assert.strictEqual(rules.shotScore(8, 'fast', 0, 0).base, 2400);
assert.strictEqual(rules.scoreTable(12).perfect, 15000);
assert.strictEqual(rules.scoreTable(21).perfect, 30000);

assert.ok(rules.waveDuration(10, 'A') < rules.waveDuration(1, 'A'));
assert.ok(rules.waveDuration(8, 'D') < rules.waveDuration(8, 'A'));
assert.ok(rules.speedScale(10, 'D') > rules.speedScale(10, 'A'));
assert.strictEqual(rules.environmentFor(1, 'A'), 'prairie');
assert.strictEqual(rules.environmentFor(3, 'A'), 'forest');
assert.strictEqual(rules.environmentFor(5, 'B'), 'desert');
assert.strictEqual(rules.environmentFor(7, 'C'), 'road');
assert.strictEqual(rules.environmentFor(9, 'A'), 'night');
assert.strictEqual(rules.environmentFor(11, 'A'), 'flag');
assert.strictEqual(rules.environmentFor(1, 'E'), 'night');

const actor = { kind: 'michael', x: 200, y: 400, pose: 'run' };
const box = rules.hitbox(actor, 1);
assert.ok(rules.ellipseHit(box.cx, box.cy, box.cx, box.cy, box.hw, box.hh));
assert.ok(!rules.ellipseHit(box.cx + box.hw + 3, box.cy, box.cx, box.cy, box.hw, box.hh));
const crouched = rules.hitbox({ kind: 'michael', x: 200, y: 400, pose: 'crouch' }, 1);
assert.ok(crouched.hh < box.hh);
const car = rules.hitbox({ kind: 'kitt', x: 200, y: 400, pose: 'drive' }, 1);
assert.ok(car.hw > box.hw);
assert.ok(rules.qualifies([], 100));
assert.ok(!rules.qualifies([], 0));
assert.ok(!rules.qualifies([{ score: 500 }, { score: 400 }, { score: 300 }, { score: 200 }, { score: 100 }], 100));
assert.ok(rules.qualifies([{ score: 500 }, { score: 400 }, { score: 300 }, { score: 200 }, { score: 100 }], 150));

let previous = rules.waveDuration(1, 'A');
for (let round = 2; round <= 20; round++) {
  const next = rules.waveDuration(round, 'A');
  assert.ok(next <= previous);
  previous = next;
}

console.log('rules.test.cjs OK');
