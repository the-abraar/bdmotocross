// Run: node --test tests/
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

test('site service worker deletes only its own old caches', async () => {
  const on = {}, deleted = [];
  const src = readFileSync(new URL('../website/sw.js', import.meta.url), 'utf8');
  const current = src.match(/CACHE_NAME = '([^']+)'/)[1];
  vm.runInNewContext(src, {
    self: { addEventListener: (type, fn) => { on[type] = fn; }, clients: { claim() {} } },
    caches: { keys: async () => ['bmca-cache-v1', current, 'bmca-timing-v1'], delete: async (k) => deleted.push(k) },
  });
  let done;
  on.activate({ waitUntil: (p) => { done = p; } });
  await done;
  assert.deepEqual(deleted, ['bmca-cache-v1']);
});

for (const file of ['sw.js', 'timing/sw.js']) {
  test(`website/${file} answers from its own cache, not another worker's older copy`, async () => {
    const on = {};
    const src = readFileSync(new URL(`../website/${file}`, import.meta.url), 'utf8');
    const own = src.match(/const CACHE(?:_NAME)? = '([^']+)'/)[1];
    const res = { ok: true, status: 200, type: 'basic', clone: () => res };
    vm.runInNewContext(src, {
      URL,
      location: { origin: 'https://site.test' },
      self: { addEventListener: (type, fn) => { on[type] = fn; } },
      fetch: async () => res,
      caches: { match: async () => 'other cache', open: async (name) => ({ match: async () => name, put: async () => {} }) },
    });
    let answer;
    on.fetch({ request: { method: 'GET', url: 'https://site.test/timing/' }, respondWith: (p) => { answer = p; }, waitUntil() {} });
    assert.equal(await answer, own);
  });
}
