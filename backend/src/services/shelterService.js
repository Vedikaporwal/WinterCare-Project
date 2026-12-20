import { repo } from '../repositories/index.js';
import { newId, now } from '../utils/id.js';
import { forbidden, notFound } from '../utils/errors.js';
import { audit } from './auditService.js';

const orgBadge = (o) => ({ organization: o?.name, organizationVerified: !!o?.verified });

/* ---------- public ---------- */
export async function publicShelters({ city, q } = {}) {
  const [shelters, orgs] = await Promise.all([city ? repo.queryBy('shelters', 'city', city) : repo.scan('shelters'), repo.scan('organizations')]);
  const byOrg = Object.fromEntries(orgs.map((o) => [o.id, o]));
  const term = (q || '').toLowerCase();
  return shelters
    .filter((s) => byOrg[s.orgId]?.status === 'active')
    .filter((s) => !term || `${s.name} ${s.city} ${byOrg[s.orgId]?.name}`.toLowerCase().includes(term))
    .map((s) => ({ ...s, contactPhone: undefined, ...orgBadge(byOrg[s.orgId]) }))
    .sort((a, b) => (b.organizationVerified - a.organizationVerified) || a.name.localeCompare(b.name));
}
export async function publicResources({ category, city, q } = {}) {
  const [resources, shelters, orgs] = await Promise.all([repo.scan('resources'), repo.scan('shelters'), repo.scan('organizations')]);
  const sMap = Object.fromEntries(shelters.map((s) => [s.id, s]));
  const oMap = Object.fromEntries(orgs.map((o) => [o.id, o]));
  const term = (q || '').toLowerCase();
  return resources
    .filter((r) => r.quantity > 0 && sMap[r.shelterId] && oMap[r.orgId]?.status === 'active')
    .filter((r) => !category || r.category === category)
    .filter((r) => !city || sMap[r.shelterId].city.toLowerCase() === city.toLowerCase())
    .filter((r) => !term || `${r.name} ${sMap[r.shelterId].city}`.toLowerCase().includes(term))
    .map((r) => ({ ...r, shelterName: sMap[r.shelterId].name, city: sMap[r.shelterId].city, ...orgBadge(oMap[r.orgId]) }));
}
export async function publicStats() {
  const [shelters, resources, requests, users] = await Promise.all([repo.scan('shelters'), repo.scan('resources'), repo.scan('requests'), repo.scan('users')]);
  return {
    shelters: shelters.length, resourceListings: resources.length,
    requestsCompleted: requests.filter((r) => r.status === 'Completed').length,
    volunteers: users.filter((u) => u.role === 'volunteer' && u.status === 'active').length,
    containsDemoData: [...shelters, ...users].some((x) => x.isDemo),
  };
}

/* ---------- organization (all writes verify ownership) ---------- */
export const getOrg = async (user) => repo.get('organizations', user.orgId);
export async function updateOrg(user, patch) {
  const clean = Object.fromEntries(Object.entries(patch).filter(([, v]) => v !== undefined));
  return repo.update('organizations', user.orgId, { ...clean, updatedAt: now() });
}
export const orgShelters = (user) => repo.queryBy('shelters', 'orgId', user.orgId);
export async function createShelter(user, input) {
  const s = { id: newId('shl'), createdAt: now(), updatedAt: now(), orgId: user.orgId, ...input, isDemo: !!user.isDemo };
  await repo.create('shelters', s);
  await audit(user, 'shelter.created', s.id);
  return s;
}
async function ownShelter(user, id) {
  const s = await repo.get('shelters', id);
  if (!s) throw notFound('Shelter not found');
  if (s.orgId !== user.orgId) throw forbidden('This shelter belongs to another organization');
  return s;
}
export async function updateShelter(user, id, input) {
  await ownShelter(user, id);
  return repo.update('shelters', id, { ...input, updatedAt: now() });
}
export async function deleteShelter(user, id) {
  await ownShelter(user, id);
  const res = await repo.queryBy('resources', 'shelterId', id);
  await Promise.all(res.map((r) => repo.delete('resources', r.id)));
  await repo.delete('shelters', id);
  await audit(user, 'shelter.deleted', id);
}
export async function shelterResources(user, shelterId) { await ownShelter(user, shelterId); return repo.queryBy('resources', 'shelterId', shelterId); }
export async function createResource(user, shelterId, input) {
  await ownShelter(user, shelterId);
  const r = { id: newId('res'), createdAt: now(), updatedAt: now(), orgId: user.orgId, shelterId, ...input, isDemo: !!user.isDemo };
  return repo.create('resources', r);
}
export async function updateResource(user, id, input) {
  const r = await repo.get('resources', id);
  if (!r) throw notFound('Resource not found');
  if (r.orgId !== user.orgId) throw forbidden('This resource belongs to another organization');
  return repo.update('resources', id, { ...input, updatedAt: now() });
}
export async function deleteResource(user, id) {
  const r = await repo.get('resources', id);
  if (!r) throw notFound('Resource not found');
  if (r.orgId !== user.orgId) throw forbidden('This resource belongs to another organization');
  await repo.delete('resources', id);
}
