import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import vm from 'node:vm';

const root = new URL('.', import.meta.url);
const html = await readFile(new URL('remote.html', root), 'utf8');
const source = await readFile(new URL('remote.js', root), 'utf8');
const ids = [...html.matchAll(/data-test="([^"]+)"/g)].map((m) => m[1]);
assert.deepEqual(ids, ['passenger-a', 'passenger-b', 'driver-a', 'driver-b', 'spare-a', 'spare-b']);
assert(!/data-test="(?:r1|r2)"/i.test(html));

const calls = [];
const buttons = ids.map((id) => ({
  dataset: { test: id }, disabled: false, textContent: `Activer ${id}`,
  addEventListener(_type, callback) { this.click = callback; },
}));
const status = { textContent: '' };
const replies = [
  { ok: true, json: async () => ({ ticket: 'mock-ticket' }) },
  { ok: true, json: async () => ({ relay: 3, durationMs: 150, contactVerified: false }) },
];
const context = {
  document: { querySelectorAll: () => buttons, querySelector: () => status },
  fetch: async (path, options) => { calls.push({ path, options }); return replies.shift(); },
};
vm.runInNewContext(source, context);
await buttons[0].click();
assert.deepEqual(calls.map((x) => x.path), ['/relay-bench/ticket', '/relay-bench/check']);
assert.equal(JSON.parse(calls[0].options.body).test, 'passenger-a');
assert.equal(JSON.parse(calls[1].options.body).ticket, 'mock-ticket');
assert.equal(calls[0].options.credentials, 'same-origin');
assert.match(status.textContent, /contact physique non vérifié/i);
assert(buttons.every((b) => !b.disabled));
console.log('PASS: six outputs R3–R8 only; same-origin session; ticket then one pulse; no physical action in mock.');
