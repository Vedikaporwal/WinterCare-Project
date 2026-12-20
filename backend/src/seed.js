// Seeds clearly-labelled DEMONSTRATION data (all records have isDemo: true). No real people or verified shelters.
import bcrypt from 'bcryptjs';
import { repo } from './repositories/index.js';
import { newId, now } from './utils/id.js';

export const DEMO_PASSWORD = 'Demo@1234';
export async function seed({ reset = true } = {}) {
  if (reset && repo.mode === 'local') await repo.reset();
  const passwordHash = await bcrypt.hash(DEMO_PASSWORD, 10);
  const mk = async (u) => { const user = { id: newId('usr'), createdAt: now(), passwordHash, status: 'active', isDemo: true, skills: [], available: true, phone: '', ...u }; await repo.create('users', user); return user; };

  await mk({ name: 'Demo Admin', email: 'admin@wintercare.demo', role: 'admin' });
  const person = await mk({ name: 'Demo Person', email: 'person@wintercare.demo', role: 'person', city: 'Shimla', phone: '+91 90000 00001' });
  const v1 = await mk({ name: 'Demo Volunteer', email: 'volunteer@wintercare.demo', role: 'volunteer', city: 'Shimla', skills: ['Driving', 'First aid'] });
  await mk({ name: 'Demo Volunteer Two', email: 'volunteer2@wintercare.demo', role: 'volunteer', city: 'Manali', skills: ['Logistics'] });

  const orgs = [
    { email: 'ngo@wintercare.demo', name: 'Demo Himalayan Relief Trust', city: 'Shimla', verified: true },
    { email: 'ngo2@wintercare.demo', name: 'Demo Valley Care Society', city: 'Manali', verified: false },
  ];
  const orgUsers = [];
  for (const o of orgs) {
    const user = await mk({ name: `${o.name} Admin`, email: o.email, role: 'org', city: o.city, phone: '+91 90000 00002' });
    const org = { id: newId('org'), createdAt: now(), ownerId: user.id, name: o.name, description: 'DEMONSTRATION organization created for the hackathon demo.', contactEmail: o.email, contactPhone: '+91 90000 00002', verified: o.verified, status: 'active', isDemo: true };
    await repo.create('organizations', org);
    await repo.update('users', user.id, { orgId: org.id });
    const shelter = { id: newId('shl'), createdAt: now(), updatedAt: now(), orgId: org.id, name: `${o.city} Demo Night Shelter`, address: `Demo address, ${o.city}`, city: o.city, contactPhone: '+91 90000 00003', contactEmail: o.email, capacityTotal: 60, capacityAvailable: o.verified ? 24 : 40, facilities: ['Heating', 'Beds', 'Hot meals', 'First-aid corner'], isDemo: true };
    await repo.create('shelters', shelter);
    const items = [['blankets', 'Wool blankets', 120, 'pcs'], ['clothing', 'Winter jackets (adult)', 45, 'pcs'], ['food', 'Hot meal packs', 200, 'packs'], ['water', 'Drinking water', 300, 'litres'], ['medical', 'Basic first-aid kits', 15, 'kits']];
    for (const [category, name, quantity, unit] of items) await repo.create('resources', { id: newId('res'), createdAt: now(), updatedAt: now(), orgId: org.id, shelterId: shelter.id, category, name, quantity, unit, isDemo: true });
    orgUsers.push({ user, org });
  }
  // A few sample requests in different states (sample data, no real vulnerable people).
  const at = (m) => new Date(Date.now() - m * 60000).toISOString();
  const sample = (category, urgency, status, extra = {}) => ({ id: newId('req'), createdAt: at(120), updatedAt: at(60), userId: person.id, requesterName: 'Demo', category, city: 'Shimla', locationDetail: 'DEMO location near the Mall Road bus stop', description: `Demonstration request: need ${category} support.`, urgency, peopleCount: 2, contactPhone: '+91 90000 00001', status, statusHistory: [{ status: 'Pending', at: at(120), by: 'person', note: 'Request submitted' }], isDemo: true, ...extra });
  await repo.create('requests', sample('blankets', 'high', 'Pending'));
  await repo.create('requests', sample('food', 'medium', 'Pending'));
  await repo.create('requests', sample('clothing', 'medium', 'Accepted', { orgId: orgUsers[0].org.id, statusHistory: [{ status: 'Pending', at: at(120), by: 'person', note: 'Request submitted' }, { status: 'Accepted', at: at(90), by: 'org', note: 'Accepted by organization' }] }));
  await repo.create('requests', sample('shelter', 'critical', 'Completed', { orgId: orgUsers[0].org.id, volunteerId: v1.id, completedAt: at(30), statusHistory: ['Pending', 'Accepted', 'Assigned', 'In Progress', 'Completed'].map((s, i) => ({ status: s, at: at(120 - i * 20), by: 'demo', note: '' })) }));
  return { demoPassword: DEMO_PASSWORD };
}
if (process.argv[1]?.endsWith('seed.js')) { await seed(); console.log(`Seeded demo data. All demo accounts use password: ${DEMO_PASSWORD}`); setTimeout(() => process.exit(0), 400); }
