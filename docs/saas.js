// Multi-tenant SaaS core: tenant isolation, roles/permissions, plans with quotas, usage-based invoicing (integer cents), tamper-evident audit log.
export const PLANS = { free: { price: 0, seats: 3, includedCalls: 1000, overageCentsPer1000: 0, hardCap: true }, pro: { price: 4900, seats: 20, includedCalls: 100000, overageCentsPer1000: 50 }, enterprise: { price: 49900, seats: 500, includedCalls: 5000000, overageCentsPer1000: 20 } };
export const ROLES = { owner: ['member:*', 'billing:*', 'data:*', 'audit:read'], admin: ['member:*', 'data:*', 'audit:read'], member: ['data:read', 'data:write'], viewer: ['data:read'] };
const can = (role, perm) => (ROLES[role] || []).some(p => p === perm || (p.endsWith(':*') && perm.startsWith(p.slice(0, -1))));
const fnv = s => { let h = 0x811c9dc5; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; } return h.toString(16).padStart(8, '0'); };   // demo hash; use SHA-256 in production
export class Platform {
  constructor() { this.tenants = new Map(); this.audit = []; this.n = 0; }
  _log(tenantId, actor, action, detail = {}) { const prev = this.audit.at(-1)?.hash || 'genesis'; const e = { seq: this.audit.length + 1, tenantId, actor, action, detail }; e.hash = fnv(prev + JSON.stringify(e)); this.audit.push(e); }
  createTenant(name, ownerEmail, plan = 'free') { if (!PLANS[plan]) throw new Error('unknown plan'); const id = 't' + (++this.n); this.tenants.set(id, { id, name, plan, members: new Map([[ownerEmail, 'owner']]), data: new Map(), usage: 0 }); this._log(id, ownerEmail, 'tenant.create', { plan }); return id; }
  _t(id) { const t = this.tenants.get(id); if (!t) throw new Error('unknown tenant'); return t; }
  // Every operation takes (tenantId, actor): the actor must be a member OF THAT TENANT. Cross-tenant access is impossible by construction.
  _auth(tid, actor, perm) { const t = this._t(tid); const role = t.members.get(actor); if (!role) { this._log(tid, actor, 'access.denied', { perm, reason: 'not a member' }); throw new Error('forbidden'); } if (!can(role, perm)) { this._log(tid, actor, 'access.denied', { perm }); throw new Error('forbidden'); } return t; }
  invite(tid, actor, email, role) { const t = this._auth(tid, actor, 'member:invite'); if (!ROLES[role] || role === 'owner') throw new Error('invalid role'); if (t.members.size >= PLANS[t.plan].seats) throw new Error('seat limit reached: upgrade plan'); t.members.set(email, role); this._log(tid, actor, 'member.invite', { email, role }); }
  removeMember(tid, actor, email) { const t = this._auth(tid, actor, 'member:remove'); if (t.members.get(email) === 'owner') throw new Error('cannot remove owner'); t.members.delete(email); this._log(tid, actor, 'member.remove', { email }); }
  write(tid, actor, key, val) { const t = this._auth(tid, actor, 'data:write'); this._meter(t); t.data.set(key, val); this._log(tid, actor, 'data.write', { key }); }
  read(tid, actor, key) { const t = this._auth(tid, actor, 'data:read'); this._meter(t); return t.data.get(key); }
  _meter(t) { const p = PLANS[t.plan]; if (p.hardCap && t.usage >= p.includedCalls) throw new Error('quota exceeded: upgrade plan'); t.usage++; }
  changePlan(tid, actor, plan) { const t = this._auth(tid, actor, 'billing:manage'); if (!PLANS[plan]) throw new Error('unknown plan'); if (t.members.size > PLANS[plan].seats) throw new Error('too many members for target plan'); const from = t.plan; t.plan = plan; this._log(tid, actor, 'plan.change', { from, to: plan }); }
  invoice(tid, actor) { const t = this._auth(tid, actor, 'billing:read'); const p = PLANS[t.plan]; const over = Math.max(0, t.usage - p.includedCalls); const overage = Math.ceil(over / 1000) * p.overageCentsPer1000; return { plan: t.plan, base: p.price, usage: t.usage, overageCalls: over, overage, total: p.price + overage }; }
  auditFor(tid, actor) { this._auth(tid, actor, 'audit:read'); return this.audit.filter(e => e.tenantId === tid); }
  verifyAudit() { let prev = 'genesis'; for (const e of this.audit) { const { hash, ...rest } = e; if (fnv(prev + JSON.stringify(rest)) !== hash) return { ok: false, brokenAt: e.seq }; prev = hash; } return { ok: true }; }
}
