import test from 'node:test';
import assert from 'node:assert/strict';
import { server } from '../server/server.js';
test('HTTP isolation', async (t) => { await new Promise(r => server.listen(0, r)); t.after(() => server.close()); const b = 'http://localhost:' + server.address().port; const h = u => ({ 'x-user': u });
  const { id } = await (await fetch(b + '/tenants', { method: 'POST', headers: h('a@a.com'), body: JSON.stringify({ name: 'A' }) })).json(); assert.equal((await fetch(`${b}/tenants/${id}/data/k`, { method: 'PUT', headers: h('a@a.com'), body: '{"value":1}' })).status, 200); assert.equal((await fetch(`${b}/tenants/${id}/data/k`, { headers: h('evil@x.com') })).status, 403); });
