import { repo, ConditionFailed } from '../repositories/index.js';
import { newId, now } from '../utils/id.js';
import { badRequest, conflict, forbidden, notFound } from '../utils/errors.js';
import { audit } from './auditService.js';
import { notify, notifyMany } from './notificationService.js';

export const STATUS = { PENDING: 'Pending', ACCEPTED: 'Accepted', ASSIGNED: 'Assigned', IN_PROGRESS: 'In Progress', COMPLETED: 'Completed', CANCELLED: 'Cancelled', REJECTED: 'Rejected' };
const ACTIVE = [STATUS.PENDING, STATUS.ACCEPTED, STATUS.ASSIGNED, STATUS.IN_PROGRESS];
const MAX_ACTIVE_PER_USER = 5;
const MAX_ACTIVE_PER_VOLUNTEER = 3;
const sameCity = (a, b) => (a || '').trim().toLowerCase() === (b || '').trim().toLowerCase();

/* ---------- visibility: private details are only shown to people who need them ---------- */
function canSeePrivate(r, viewer) {
  if (!viewer) return false;
  return viewer.role === 'admin' || r.userId === viewer.id || (viewer.role === 'org' && r.orgId && r.orgId === viewer.orgId)
    || (viewer.role === 'volunteer' && r.volunteerId === viewer.id);
}
export async function present(r, viewer) {
  const priv = canSeePrivate(r, viewer);
  const out = { ...r };
  if (!priv) { delete out.locationDetail; delete out.contactPhone; out.userId = undefined; }
  // Pickup info (the accepting organization's first shelter) is shown once a request has an organization.
  if (r.orgId && (priv || viewer?.role === 'volunteer')) {
    const [org, shelters] = await Promise.all([repo.get('organizations', r.orgId), repo.queryBy('shelters', 'orgId', r.orgId)]);
    const s = shelters[0];
    out.pickup = { organization: org?.name, shelter: s?.name, address: s?.address, city: s?.city, phone: priv ? s?.contactPhone : undefined };
  }
  return out;
}
const presentAll = (list, viewer) => Promise.all(list.map((r) => present(r, viewer)));

/* ---------- atomic status transition (conditional update => no double-accept / double-assign) ---------- */
async function transition(id, allowedFrom, to, actor, extra = {}, note = '') {
  const cur = await repo.get('requests', id);
  if (!cur) throw notFound('Request not found');
  if (!allowedFrom.includes(cur.status)) throw conflict(`This request is ${cur.status}; it can't be moved to ${to} right now.`);
  const at = now();
  const patch = { ...extra, status: to, updatedAt: at, statusHistory: [...cur.statusHistory, { status: to, at, by: actor.role, note }] };
  try {
    const updated = await repo.update('requests', id, patch, { ifEquals: { status: cur.status } });
    await audit(actor, `request.${to.toLowerCase().replace(' ', '_')}`, id, { from: cur.status, to });
    return updated;
  } catch (e) {
    if (e instanceof ConditionFailed) throw conflict('Someone else just updated this request. Please refresh and try again.');
    throw e;
  }
}

/* ---------- person ---------- */
export async function createRequest(user, input) {
  const mine = await repo.queryBy('requests', 'userId', user.id);
  const nowMs = Date.now();
  const dup = mine.find((r) => ACTIVE.includes(r.status) && r.category === input.category && r.description === input.description && nowMs - Date.parse(r.createdAt) < 10 * 60 * 1000);
  if (dup) throw conflict('You already submitted this request a moment ago. Track it under My Requests.');
  if (mine.filter((r) => ACTIVE.includes(r.status)).length >= MAX_ACTIVE_PER_USER) {
    throw badRequest(`You have ${MAX_ACTIVE_PER_USER} active requests. Please wait for one to complete or cancel it first.`);
  }
  const at = now();
  const r = {
    id: newId('req'), createdAt: at, updatedAt: at, userId: user.id, requesterName: user.name.split(' ')[0],
    category: input.category, city: input.city, locationDetail: input.locationDetail, description: input.description,
    urgency: input.urgency, peopleCount: input.peopleCount, contactPhone: input.contactPhone || user.phone || '',
    status: STATUS.PENDING, statusHistory: [{ status: STATUS.PENDING, at, by: 'person', note: 'Request submitted' }], isDemo: !!user.isDemo,
  };
  await repo.create('requests', r);
  await audit(user, 'request.created', r.id, { category: r.category, urgency: r.urgency });
  // Notify organizations. Message carries NO name, phone or street address.
  const orgUsers = await repo.queryBy('users', 'role', 'org');
  await notifyMany(orgUsers.filter((u) => u.status === 'active').map((u) => u.id), 'request.created', `New ${r.urgency}-urgency ${r.category} request in ${r.city}.`, r.id);
  return present(r, user);
}
export const listMine = async (user) => presentAll(await repo.queryBy('requests', 'userId', user.id), user);

export async function cancel(user, id) {
  const r = await repo.get('requests', id);
  if (!r || r.userId !== user.id) throw notFound('Request not found');
  if (r.status !== STATUS.PENDING) throw conflict('This request has already been accepted or closed, so it can no longer be cancelled.');
  return present(await transition(id, [STATUS.PENDING], STATUS.CANCELLED, user, {}, 'Cancelled by requester'), user);
}

export async function getOne(user, id) {
  const r = await repo.get('requests', id);
  if (!r) throw notFound('Request not found');
  const visible = user.role === 'admin' || r.userId === user.id
    || (user.role === 'org' && (r.status === STATUS.PENDING || r.orgId === user.orgId))
    || (user.role === 'volunteer' && (r.status === STATUS.ACCEPTED || r.volunteerId === user.id));
  if (!visible) throw forbidden('You cannot view this request');
  const out = await present(r, user);
  if (r.volunteerId && (user.role === 'admin' || user.role === 'org' || r.userId === user.id)) {
    const v = await repo.get('users', r.volunteerId);
    out.volunteer = v && { id: v.id, name: v.name };
  }
  return out;
}

/* ---------- organization ---------- */
export async function orgRequests(org) {
  const [pending, mine] = await Promise.all([repo.queryBy('requests', 'status', STATUS.PENDING), repo.queryBy('requests', 'orgId', org.orgId)]);
  return presentAll([...pending, ...mine].sort((a, b) => b.createdAt.localeCompare(a.createdAt)), org);
}
export async function accept(org, id) {
  const r = await transition(id, [STATUS.PENDING], STATUS.ACCEPTED, org, { orgId: org.orgId, acceptedAt: now() }, 'Accepted by organization');
  await notify(r.userId, 'request.accepted', 'Good news: an organization accepted your WinterCare request.', id);
  return present(r, org);
}
export async function reject(org, id, reason) {
  const r = await transition(id, [STATUS.PENDING], STATUS.REJECTED, org, { rejectionReason: reason, orgId: org.orgId }, reason);
  await notify(r.userId, 'request.rejected', 'An organization could not take your request. Please open it for details and consider re-submitting.', id);
  return present(r, org);
}
export async function listVolunteers(org) {
  const vols = (await repo.queryBy('users', 'role', 'volunteer')).filter((v) => v.status === 'active' && v.available !== false);
  return vols.map((v) => ({ id: v.id, name: v.name, city: v.city, skills: v.skills || [] }));
}
export async function assign(org, id, volunteerId) {
  const cur = await repo.get('requests', id);
  if (!cur || cur.orgId !== org.orgId) throw notFound('Request not found');
  const v = await repo.get('users', volunteerId);
  if (!v || v.role !== 'volunteer' || v.status !== 'active' || v.available === false) throw badRequest('That volunteer is not available');
  await assertVolunteerCapacity(v.id);
  const r = await transition(id, [STATUS.ACCEPTED], STATUS.ASSIGNED, org, { volunteerId: v.id, assignedAt: now() }, 'Volunteer assigned');
  await repo.create('assignments', { id: newId('asg'), createdAt: now(), requestId: id, volunteerId: v.id, orgId: org.orgId, status: STATUS.ASSIGNED });
  await notify(v.id, 'assignment.created', `You have a new ${r.category} delivery assignment in ${r.city}.`, id);
  await notify(r.userId, 'request.assigned', 'A volunteer has been assigned to your request.', id);
  return present(r, org);
}

/* ---------- volunteer ---------- */
async function assertVolunteerCapacity(volunteerId) {
  const active = (await repo.queryBy('requests', 'volunteerId', volunteerId)).filter((r) => [STATUS.ASSIGNED, STATUS.IN_PROGRESS].includes(r.status));
  if (active.length >= MAX_ACTIVE_PER_VOLUNTEER) throw badRequest(`Volunteers can hold ${MAX_ACTIVE_PER_VOLUNTEER} active assignments at a time.`);
}
export async function opportunities(vol, { all } = {}) {
  const list = (await repo.queryBy('requests', 'status', STATUS.ACCEPTED)).filter((r) => all || sameCity(r.city, vol.city));
  return presentAll(list, vol);
}
export async function claim(vol, id) {
  const cur = await repo.get('requests', id);
  if (!cur) throw notFound('Request not found');
  if (!sameCity(cur.city, vol.city)) throw forbidden('This request is outside your city. Update your profile city to take it.');
  await assertVolunteerCapacity(vol.id);
  // Conditional update on status=Accepted: if two volunteers click at once, exactly one wins.
  const r = await transition(id, [STATUS.ACCEPTED], STATUS.ASSIGNED, vol, { volunteerId: vol.id, assignedAt: now() }, 'Accepted by volunteer');
  await repo.create('assignments', { id: newId('asg'), createdAt: now(), requestId: id, volunteerId: vol.id, orgId: r.orgId, status: STATUS.ASSIGNED });
  const orgOwner = (await repo.get('organizations', r.orgId))?.ownerId;
  await notify(r.userId, 'request.assigned', 'A volunteer has taken your request and will be in touch.', id);
  if (orgOwner) await notify(orgOwner, 'assignment.claimed', `A volunteer accepted a ${r.category} request in ${r.city}.`, id);
  return present(r, vol);
}
export const myAssignments = async (vol) => presentAll(await repo.queryBy('requests', 'volunteerId', vol.id), vol);

/* ---------- progress (volunteer or the accepting organization) ---------- */
export async function progress(actor, id, to, note = '') {
  const cur = await repo.get('requests', id);
  if (!cur) throw notFound('Request not found');
  const isVol = actor.role === 'volunteer' && cur.volunteerId === actor.id;
  const isOrg = actor.role === 'org' && cur.orgId === actor.orgId;
  if (!isVol && !isOrg) throw forbidden('You are not responsible for this request');
  const from = to === STATUS.IN_PROGRESS ? (isVol ? [STATUS.ASSIGNED] : [STATUS.ACCEPTED, STATUS.ASSIGNED]) : [STATUS.IN_PROGRESS];
  const extra = to === STATUS.COMPLETED ? { completedAt: now(), completedBy: actor.role } : {};
  const r = await transition(id, from, to, actor, extra, note || `Marked ${to}`);
  const asg = (await repo.queryBy('assignments', 'requestId', id))[0];
  if (asg) await repo.update('assignments', asg.id, { status: to, updatedAt: now() });
  await notify(r.userId, `request.${to === STATUS.COMPLETED ? 'completed' : 'in_progress'}`,
    to === STATUS.COMPLETED ? 'Your request has been marked completed. We hope you are warm and safe.' : 'Help is on the way: your request is now in progress.', id);
  if (to === STATUS.COMPLETED && r.orgId) {
    const ownerId = (await repo.get('organizations', r.orgId))?.ownerId;
    if (ownerId && ownerId !== actor.id) await notify(ownerId, 'request.completed', `A ${r.category} request in ${r.city} was marked completed.`, id);
  }
  return present(r, actor);
}
