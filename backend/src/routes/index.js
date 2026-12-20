import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import { env } from '../config/env.js';
import { asyncHandler as h } from '../utils/asyncHandler.js';
import { authenticate, requireRole } from '../middleware/auth.js';
import * as S from '../validators/schemas.js';
import * as auth from '../services/authService.js';
import * as reqSvc from '../services/requestService.js';
import * as shelters from '../services/shelterService.js';
import * as admin from '../services/adminService.js';
import { snsEnabled } from '../services/notificationService.js';
import { repo } from '../repositories/index.js';
import { audit } from '../services/auditService.js';
import { notFound } from '../utils/errors.js';

const limiter = (max, windowMs = 15 * 60 * 1000) => rateLimit({ windowMs, max, standardHeaders: true, legacyHeaders: false, message: { error: 'Too many attempts. Please wait a few minutes and try again.' } });
const r = Router();

r.get('/health', (_q, res) => res.json({ ok: true, database: repo.mode === 'dynamodb' ? 'AWS DynamoDB' : 'local demo store (JSON file)', notifications: snsEnabled() ? 'Amazon SNS' : 'in-app only (SNS not configured)' }));

/* ---- public ---- */
r.get('/public/shelters', h(async (q, res) => res.json(await shelters.publicShelters(q.query))));
r.get('/public/resources', h(async (q, res) => res.json(await shelters.publicResources(q.query))));
r.get('/public/stats', h(async (_q, res) => res.json(await shelters.publicStats())));
r.post('/public/contact', limiter(10), h(async (q, res) => {
  const body = S.contactSchema.parse(q.body);
  await audit(null, 'contact.message', body.email, { name: body.name, length: body.message.length });
  res.status(201).json({ ok: true, message: 'Thanks, your message was received.' });
}));

/* ---- auth ---- */
r.post('/auth/register', limiter(env.authRateLimit), h(async (q, res) => res.status(201).json(await auth.register(S.registerSchema.parse(q.body)))));
r.post('/auth/login', limiter(env.authRateLimit), h(async (q, res) => res.json(await auth.login(S.loginSchema.parse(q.body)))));
r.get('/auth/me', authenticate, (q, res) => res.json({ user: auth.publicUser(q.user) }));
r.patch('/auth/me', authenticate, h(async (q, res) => {
  const patch = S.profileSchema.parse(q.body);
  if (q.user.role !== 'volunteer') { delete patch.skills; delete patch.available; }
  res.json({ user: auth.publicUser(await repo.update('users', q.user.id, patch)) });
}));

/* ---- notifications (any signed-in user) ---- */
r.get('/notifications', authenticate, h(async (q, res) => res.json(await repo.queryBy('notifications', 'userId', q.user.id))));
r.post('/notifications/read-all', authenticate, h(async (q, res) => {
  const list = (await repo.queryBy('notifications', 'userId', q.user.id)).filter((n) => !n.read);
  await Promise.all(list.map((n) => repo.update('notifications', n.id, { read: true })));
  res.json({ ok: true });
}));

/* ---- requests (person) ---- */
r.post('/requests', authenticate, requireRole('person'), limiter(env.requestRateLimit, 60 * 60 * 1000), h(async (q, res) => res.status(201).json(await reqSvc.createRequest(q.user, S.createRequestSchema.parse(q.body)))));
r.get('/requests/mine', authenticate, requireRole('person'), h(async (q, res) => res.json(await reqSvc.listMine(q.user))));
r.post('/requests/:id/cancel', authenticate, requireRole('person'), h(async (q, res) => res.json(await reqSvc.cancel(q.user, q.params.id))));
r.get('/requests/:id', authenticate, h(async (q, res) => res.json(await reqSvc.getOne(q.user, q.params.id))));

/* ---- organization ---- */
const org = [authenticate, requireRole('org')];
r.get('/org/profile', ...org, h(async (q, res) => res.json(await shelters.getOrg(q.user))));
r.put('/org/profile', ...org, h(async (q, res) => res.json(await shelters.updateOrg(q.user, S.orgProfileSchema.parse(q.body)))));
r.get('/org/shelters', ...org, h(async (q, res) => res.json(await shelters.orgShelters(q.user))));
r.post('/org/shelters', ...org, h(async (q, res) => res.status(201).json(await shelters.createShelter(q.user, S.shelterSchema.parse(q.body)))));
r.put('/org/shelters/:id', ...org, h(async (q, res) => res.json(await shelters.updateShelter(q.user, q.params.id, S.shelterSchema.parse(q.body)))));
r.delete('/org/shelters/:id', ...org, h(async (q, res) => { await shelters.deleteShelter(q.user, q.params.id); res.status(204).end(); }));
r.get('/org/shelters/:id/resources', ...org, h(async (q, res) => res.json(await shelters.shelterResources(q.user, q.params.id))));
r.post('/org/shelters/:id/resources', ...org, h(async (q, res) => res.status(201).json(await shelters.createResource(q.user, q.params.id, S.resourceSchema.parse(q.body)))));
r.put('/org/resources/:id', ...org, h(async (q, res) => res.json(await shelters.updateResource(q.user, q.params.id, S.resourceSchema.parse(q.body)))));
r.delete('/org/resources/:id', ...org, h(async (q, res) => { await shelters.deleteResource(q.user, q.params.id); res.status(204).end(); }));
r.get('/org/requests', ...org, h(async (q, res) => res.json(await reqSvc.orgRequests(q.user))));
r.get('/org/volunteers', ...org, h(async (q, res) => res.json(await reqSvc.listVolunteers(q.user))));
r.post('/org/requests/:id/accept', ...org, h(async (q, res) => res.json(await reqSvc.accept(q.user, q.params.id))));
r.post('/org/requests/:id/reject', ...org, h(async (q, res) => res.json(await reqSvc.reject(q.user, q.params.id, S.rejectSchema.parse(q.body).reason))));
r.post('/org/requests/:id/assign', ...org, h(async (q, res) => res.json(await reqSvc.assign(q.user, q.params.id, S.assignSchema.parse(q.body).volunteerId))));

/* ---- progress: accepting org OR the assigned volunteer (ownership checked in service) ---- */
r.post('/requests/:id/progress', authenticate, requireRole('org', 'volunteer'), h(async (q, res) => {
  const b = S.progressSchema.parse(q.body);
  res.json(await reqSvc.progress(q.user, q.params.id, b.status, b.note));
}));

/* ---- volunteer ---- */
const vol = [authenticate, requireRole('volunteer')];
r.get('/volunteer/opportunities', ...vol, h(async (q, res) => res.json(await reqSvc.opportunities(q.user, { all: q.query.all === '1' }))));
r.post('/volunteer/requests/:id/claim', ...vol, h(async (q, res) => res.json(await reqSvc.claim(q.user, q.params.id))));
r.get('/volunteer/assignments', ...vol, h(async (q, res) => res.json(await reqSvc.myAssignments(q.user))));

/* ---- admin ---- */
const adm = [authenticate, requireRole('admin')];
r.get('/admin/overview', ...adm, h(async (_q, res) => res.json(await admin.overview())));
r.get('/admin/users', ...adm, h(async (_q, res) => res.json(await admin.users())));
r.patch('/admin/users/:id', ...adm, h(async (q, res) => res.json(await admin.setUserStatus(q.user, q.params.id, S.adminUserSchema.parse(q.body).status))));
r.get('/admin/organizations', ...adm, h(async (_q, res) => res.json(await admin.organizations())));
r.patch('/admin/organizations/:id', ...adm, h(async (q, res) => res.json(await admin.updateOrg(q.user, q.params.id, S.adminOrgSchema.parse(q.body)))));
r.get('/admin/requests', ...adm, h(async (_q, res) => res.json(await admin.allRequests())));
r.get('/admin/audit', ...adm, h(async (_q, res) => res.json(await admin.auditLogs())));
r.get('/admin/suspicious', ...adm, h(async (_q, res) => res.json(await admin.suspicious())));

r.use('/*', (_q, _s, next) => next(notFound('Route not found')));
export default r;
