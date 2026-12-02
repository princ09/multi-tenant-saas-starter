import http from 'node:http';
import { Platform } from '../docs/saas.js';
export const platform = new Platform(); const J = (res, c, o) => { res.writeHead(c, { 'content-type': 'application/json' }); res.end(JSON.stringify(o)); };
// NOTE: actor comes from an x-user header for demo purposes. Real systems derive it from a verified JWT (see auth-jwt-rbac-service).
export const server = http.createServer((req, res) => { const p = new URL(req.url, 'http://x').pathname.split('/').filter(Boolean), actor = req.headers['x-user']; let d = ''; req.on('data', c => d += c); req.on('end', () => { try { const b = d ? JSON.parse(d) : {};
  if (req.method === 'POST' && p[0] === 'tenants') return J(res, 201, { id: platform.createTenant(b.name, actor, b.plan) });
  if (p[0] === 'tenants' && p[2] === 'data') { if (req.method === 'PUT') { platform.write(p[1], actor, p[3], b.value); return J(res, 200, { ok: true }); } return J(res, 200, { value: platform.read(p[1], actor, p[3]) }); }
  if (p[0] === 'tenants' && p[2] === 'invoice') return J(res, 200, platform.invoice(p[1], actor)); if (p[0] === 'tenants' && p[2] === 'audit') return J(res, 200, platform.auditFor(p[1], actor)); J(res, 404, { error: 'not found' }); } catch (e) { J(res, e.message === 'forbidden' ? 403 : 400, { error: e.message }); } }); });
if (process.argv[1].endsWith('server.js')) server.listen(process.env.PORT || 3000);
