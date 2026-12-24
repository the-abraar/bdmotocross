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
