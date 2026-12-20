const test = require('node:test');
const assert = require('node:assert/strict');
const source = require('node:fs').readFileSync(require.resolve('../gd-api.js'), 'utf8');
for (const [path, status, rotated, expected] of [
  ['/me', 401, false, null],
  ['/me/summary', 401, true, 'new'],
  ['/shop', 401, false, 'original'],
  ['/me/vip', 503, false, 'original'],
  ['/me', 0, false, 'original'],
]) {
  test(path + ' status ' + status + ' rotated ' + rotated, async () => {
    const key = 'gd-member-token';
    const store = new Map([[key, 'original']]);
    const window = {};
    require('node:vm').runInNewContext(source, {
      window, location: { hostname: 'localhost' },
      localStorage: { getItem: k => store.get(k) ?? null, removeItem: k => store.delete(k) },
      fetch: async () => {
        if (!status) throw new Error('offline');
        if (rotated) store.set(key, 'new');
        return { ok: false, status, json: async () => ({ error: 'ERR_UNAUTHORIZED' }) };
      },
    });
    await assert.rejects(window.GD_API.call(path), status ? { code: 'ERR_UNAUTHORIZED' } : /offline/);
    assert.equal(store.get(key) ?? null, expected);
  });
}
