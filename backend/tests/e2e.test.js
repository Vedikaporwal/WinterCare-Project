// End-to-end API test: runs the Express app on a random port against a throwaway in-memory store.
process.env.LOCAL_DB_FILE = '';
process.env.AUTH_RATE_LIMIT = '1000';
process.env.REQUEST_RATE_LIMIT = '1000';
const { createApp } = await import('../src/app.js');
const { seed, DEMO_PASSWORD } = await import('../src/seed.js');
await seed();
const server = createApp().listen(0);
const base = `http://localhost:${server.address().port}/api`;
let pass = 0, fail = 0;
const call = async (method, path, body, token) => {
  const res = await fetch(base + path, { method, headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) }, body: body ? JSON.stringify(body) : undefined });
  const text = await res.text();
  return { status: res.status, body: text ? JSON.parse(text) : null };
};
const check = (name, cond, extra = '') => { cond ? pass++ : fail++; console.log(`${cond ? 'PASS' : 'FAIL'}  ${name} ${cond ? '' : extra}`); };
const login = async (email) => (await call('POST', '/auth/login', { email, password: DEMO_PASSWORD })).body.token;

// Registration + validation
let r = await call('POST', '/auth/register', { name: 'A', email: 'bad', password: '1', role: 'person' });
check('registration validation rejects bad input (400)', r.status === 400);
r = await call('POST', '/auth/register', { name: 'Test Person', email: 'new@test.dev', password: 'Passw0rd!', role: 'person', city: 'Shimla' });
check('registration succeeds', r.status === 201 && r.body.token);
const newPersonToken = r.body.token;
r = await call('POST', '/auth/register', { name: 'Test Person', email: 'new@test.dev', password: 'Passw0rd!', role: 'person' });
check('duplicate email rejected (409)', r.status === 409);
r = await call('POST', '/auth/register', { name: 'Hacker', email: 'h@test.dev', password: 'Passw0rd!', role: 'admin' });
check('cannot self-register as admin (400)', r.status === 400);
r = await call('POST', '/auth/login', { email: 'person@wintercare.demo', password: 'wrong' });
check('wrong password rejected (401)', r.status === 401);

const person = await login('person@wintercare.demo');
const ngo = await login('ngo@wintercare.demo');
const ngo2 = await login('ngo2@wintercare.demo');
const vol = await login('volunteer@wintercare.demo');
const vol2 = await login('volunteer2@wintercare.demo');
const admin = await login('admin@wintercare.demo');

// Authorization
check('no token => 401', (await call('GET', '/requests/mine')).status === 401);
check('person cannot open admin API (403)', (await call('GET', '/admin/overview', null, person)).status === 403);
check('volunteer cannot open org API (403)', (await call('GET', '/org/requests', null, vol)).status === 403);
check('org cannot create a request (403)', (await call('POST', '/requests', {}, ngo)).status === 403);
check('admin API works for admin', (await call('GET', '/admin/overview', null, admin)).status === 200);

// Request creation
const payload = { category: 'blankets', city: 'Shimla', locationDetail: 'Near Ridge, blue gate', description: 'Two adults need warm blankets tonight', urgency: 'high', peopleCount: 2 };
r = await call('POST', '/requests', { ...payload, description: 'short' }, person);
check('request validation rejects short description (400)', r.status === 400);
r = await call('POST', '/requests', payload, newPersonToken);
check('request created (201, Pending)', r.status === 201 && r.body.status === 'Pending');
const reqId = r.body.id;
r = await call('POST', '/requests', payload, newPersonToken);
check('duplicate submission blocked (409)', r.status === 409);

// Privacy
r = await call('GET', `/org/requests`, null, ngo);
let seen = r.body.find((x) => x.id === reqId);
check('org sees new request', !!seen);
check('org does NOT see exact location/phone before accepting', seen && !seen.locationDetail && !seen.contactPhone);
check('other person cannot read request (403)', (await call('GET', `/requests/${reqId}`, null, person)).status === 403);

// Org accept + race
const [a, b] = await Promise.all([call('POST', `/org/requests/${reqId}/accept`, null, ngo), call('POST', `/org/requests/${reqId}/accept`, null, ngo2)]);
check('concurrent accept: exactly one wins', [a.status, b.status].sort().join() === '200,409', `${a.status},${b.status}`);
const winnerToken = a.status === 200 ? ngo : ngo2;
const loserToken = a.status === 200 ? ngo2 : ngo;
check('accepting org now sees exact location', (await call('GET', `/requests/${reqId}`, null, winnerToken)).body.locationDetail === payload.locationDetail);
check('losing org cannot see private details', !(await call('GET', `/requests/${reqId}`, null, loserToken)).body.locationDetail);
check('person cannot cancel after accept (409)', (await call('POST', `/requests/${reqId}/cancel`, null, newPersonToken)).status === 409);

// Volunteer: only one can claim; city eligibility
r = await call('GET', '/volunteer/opportunities', null, vol);
check('Shimla volunteer sees the opportunity', r.body.some((x) => x.id === reqId));
check('volunteer sees no exact address before assignment', !r.body.find((x) => x.id === reqId)?.locationDetail);
check('volunteer from another city cannot claim (403)', (await call('POST', `/volunteer/requests/${reqId}/claim`, null, vol2)).status === 403);
r = await call('POST', `/volunteer/requests/${reqId}/claim`, null, vol);
check('volunteer claims (Assigned)', r.status === 200 && r.body.status === 'Assigned');
check('claimed volunteer sees location + pickup', r.body.locationDetail && r.body.pickup?.shelter);
check('second claim blocked (409)', (await call('POST', `/volunteer/requests/${reqId}/claim`, null, vol)).status === 409);
check('other volunteer cannot read private assignment (403)', (await call('GET', `/requests/${reqId}`, null, vol2)).status === 403);
check('other volunteer cannot update progress (403)', (await call('POST', `/requests/${reqId}/progress`, { status: 'In Progress' }, vol2)).status === 403);

// Progress rules
check('cannot jump to Completed from Assigned (409)', (await call('POST', `/requests/${reqId}/progress`, { status: 'Completed' }, vol)).status === 409);
check('In Progress', (await call('POST', `/requests/${reqId}/progress`, { status: 'In Progress' }, vol)).body.status === 'In Progress');
check('Completed', (await call('POST', `/requests/${reqId}/progress`, { status: 'Completed' }, vol)).body.status === 'Completed');
r = await call('GET', `/requests/${reqId}`, null, newPersonToken);
check('person sees full timeline', r.body.statusHistory.map((s) => s.status).join('>') === 'Pending>Accepted>Assigned>In Progress>Completed', r.body.statusHistory?.map((s) => s.status).join('>'));

// Notifications + audit
r = await call('GET', '/notifications', null, newPersonToken);
check('person received status notifications', r.body.length >= 3);
check('notifications contain no phone/address', !r.body.some((n) => /locationDetail|Ridge|\+91/.test(n.message)));
check('channel honestly reported as local (SNS not configured)', r.body.every((n) => n.channel === 'local'));
check('audit log recorded transitions', (await call('GET', '/admin/audit', null, admin)).body.some((l) => l.action === 'request.completed'));

// Cancel path + resources
r = await call('POST', '/requests', { ...payload, category: 'food', description: 'Need food for family of four tonight' }, newPersonToken);
check('pending request can be cancelled', (await call('POST', `/requests/${r.body.id}/cancel`, null, newPersonToken)).body.status === 'Cancelled');
r = await call('GET', '/org/shelters', null, ngo);
const shelterId = r.body[0].id;
r = await call('POST', `/org/shelters/${shelterId}/resources`, { category: 'blankets', name: 'Extra blankets', quantity: 10, unit: 'pcs' }, ngo);
check('org adds resource', r.status === 201);
const resId = r.body.id;
check('org updates quantity', (await call('PUT', `/org/resources/${resId}`, { category: 'blankets', name: 'Extra blankets', quantity: 5, unit: 'pcs' }, ngo)).body.quantity === 5);
check('other org cannot edit resource (403)', (await call('PUT', `/org/resources/${resId}`, { category: 'blankets', name: 'Hijack attempt', quantity: 1, unit: 'pcs' }, ngo2)).status === 403);
check('public shelters list works, no phone leaked', (await call('GET', '/public/shelters')).body.every((s) => !s.contactPhone));
check('capacity validation (available > total)', (await call('PUT', `/org/shelters/${shelterId}`, { name: 'Bad shelter', address: 'Some address', city: 'Shimla', capacityTotal: 5, capacityAvailable: 9, facilities: [] }, ngo)).status === 400);

// Admin moderation
const users = (await call('GET', '/admin/users', null, admin)).body;
const target = users.find((u) => u.email === 'new@test.dev');
check('admin suspends user', (await call('PATCH', `/admin/users/${target.id}`, { status: 'suspended' }, admin)).body.status === 'suspended');
check('suspended user locked out immediately (403)', (await call('GET', '/requests/mine', null, newPersonToken)).status === 403);

console.log(`\n${pass} passed, ${fail} failed`);
server.close();
process.exit(fail ? 1 : 0);
