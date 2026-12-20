import { repo } from '../repositories/index.js';
import { newId, now } from '../utils/id.js';

// Audit trail for important actions (status changes, account moderation, logins of admins).
export const audit = (actor, action, entityId, meta = {}) =>
  repo.create('auditLogs', { id: newId('log'), createdAt: now(), actorId: actor?.id || 'system', actorRole: actor?.role || 'system', action, entityId, meta });
