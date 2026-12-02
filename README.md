# Multi-tenant SaaS Starter

The core of a B2B SaaS backend: tenant isolation, role-based permissions (owner, admin, member, viewer), plan seat limits, a hard quota on the free plan, usage-based invoicing in integer cents, and a hash-chained audit log that detects edits.

**Live demo:** https://princ09.github.io/multi-tenant-saas-starter/

```bash
npm test
npm start
```

Isolation is enforced structurally: every operation takes `(tenantId, actor)` and the actor must be a member of that tenant, so there is no code path that reads another tenant's data. Denied attempts are written to the audit log.

## Honest limits
In-memory only; the audit log uses a small non-cryptographic hash for the demo (use SHA-256 plus external anchoring in production). No real payment provider (Stripe), no SSO, no invitations by email. The server trusts an `x-user` header for demo purposes; combine with `auth-jwt-rbac-service` for real identity.
