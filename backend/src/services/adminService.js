import { repo } from '../repositories/index.js';
import { notFound } from '../utils/errors.js';
import { audit } from './auditService.js';
import { publicUser } from './authService.js';

const day = (iso) => iso.slice(0, 10);

export async function overview() {
  const [users, orgs, requests] = await Promise.all([repo.scan('users'), repo.scan('organizations'), repo.scan('requests')]);
  const count = (arr, f) => arr.reduce((m, x) => ((m[f(x)] = (m[f(x)] || 0) + 1), m), {});
  const perDay = {};
  for (let i = 13; i >= 0; i--) perDay[day(new Date(Date.now() - i * 864e5).toISOString())] = 0;
  requests.forEach((r) => { if (perDay[day(r.createdAt)] !== undefined) perDay[day(r.createdAt)] += 1; });
  return {
    totals: {
      users: users.length, organizations: orgs.length, activeVolunteers: users.filter((u) => u.role === 'volunteer' && u.status === 'active').length,
      requests: requests.length, pending: requests.filter((r) => r.status === 'Pending').length, completed: requests.filter((r) => r.status === 'Completed').length,
    },
    requestsByStatus: count(requests, (r) => r.status), requestsByCategory: count(requests, (r) => r.category), usersByRole: count(users, (u) => u.role),
    requestsPerDay: Object.entries(perDay).map(([date, total]) => ({ date, total })),
  };
}
export const users = async () => (await repo.scan('users')).map(publicUser).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
export async function setUserStatus(admin, id, status) {
  const u = await repo.get('users', id);
  if (!u) throw notFound('User not found');
  if (u.role === 'admin') { const { forbidden } = await import('../utils/errors.js'); throw forbidden('Admin accounts cannot be suspended here'); }
  await repo.update('users', id, { status });
  await audit(admin, `user.${status}`, id);
  return publicUser({ ...u, status });
}
export async function organizations() {
  const [orgs, shelters] = await Promise.all([repo.scan('organizations'), repo.scan('shelters')]);
  return orgs.map((o) => ({ ...o, shelterCount: shelters.filter((s) => s.orgId === o.id).length })).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}
export async function updateOrg(admin, id, patch) {
  const o = await repo.get('organizations', id);
  if (!o) throw notFound('Organization not found');
  const clean = Object.fromEntries(Object.entries(patch).filter(([, v]) => v !== undefined));
  await audit(admin, 'organization.moderated', id, clean);
  return repo.update('organizations', id, clean);
}
export const allRequests = async () => (await repo.scan('requests')).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
export async function auditLogs(limit = 100) {
  return (await repo.scan('auditLogs')).sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, limit);
}
// Simple, explainable heuristics - a prompt for human review, not an accusation.
export async function suspicious() {
  const [requests, users] = await Promise.all([repo.scan('requests'), repo.scan('users')]);
  const uMap = Object.fromEntries(users.map((u) => [u.id, u]));
  const dayAgo = Date.now() - 864e5;
  const flags = [];
  const byUser = {};
  requests.forEach((r) => (byUser[r.userId] ||= []).push(r));
  for (const [uid, list] of Object.entries(byUser)) {
    const recent = list.filter((r) => Date.parse(r.createdAt) > dayAgo);
    if (recent.length >= 4) flags.push({ type: 'High request volume', severity: 'medium', userId: uid, userName: uMap[uid]?.name, detail: `${recent.length} requests in the last 24 hours` });
    const cancelled = list.filter((r) => r.status === 'Cancelled').length;
    if (cancelled >= 3) flags.push({ type: 'Repeated cancellations', severity: 'low', userId: uid, userName: uMap[uid]?.name, detail: `${cancelled} cancelled requests` });
    const rejected = list.filter((r) => r.status === 'Rejected').length;
    if (rejected >= 2) flags.push({ type: 'Repeated rejections', severity: 'medium', userId: uid, userName: uMap[uid]?.name, detail: `${rejected} rejected requests` });
  }
  return flags;
}
