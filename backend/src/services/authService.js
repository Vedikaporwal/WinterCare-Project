import bcrypt from 'bcryptjs';
import { repo } from '../repositories/index.js';
import { newId, now } from '../utils/id.js';
import { conflict, unauthorized, forbidden } from '../utils/errors.js';
import { signToken } from '../middleware/auth.js';
import { audit } from './auditService.js';

export const publicUser = (u) => u && ({
  id: u.id, name: u.name, email: u.email, role: u.role, phone: u.phone || '', city: u.city || '', status: u.status,
  orgId: u.orgId, skills: u.skills || [], available: u.available ?? true, isDemo: !!u.isDemo, createdAt: u.createdAt,
});

export async function register(input) {
  const existing = await repo.queryBy('users', 'email', input.email);
  if (existing.length) throw conflict('An account with this email already exists');
  const user = {
    id: newId('usr'), createdAt: now(), name: input.name, email: input.email, role: input.role,
    passwordHash: await bcrypt.hash(input.password, 10), phone: input.phone || '', city: input.city || '', status: 'active',
    skills: input.skills || [], available: true,
  };
  if (input.role === 'org') {
    const org = { id: newId('org'), createdAt: now(), ownerId: user.id, name: input.orgName, description: '', contactEmail: input.email, contactPhone: input.phone || '', verified: false, status: 'active' };
    user.orgId = org.id;
    await repo.create('organizations', org);
  }
  await repo.create('users', user);
  await audit(user, 'user.registered', user.id, { role: user.role });
  return { token: signToken(user), user: publicUser(user) };
}

export async function login({ email, password }) {
  const [user] = await repo.queryBy('users', 'email', email);
  // Same message for unknown email / wrong password to avoid account enumeration.
  const ok = user && (await bcrypt.compare(password, user.passwordHash));
  if (!ok) throw unauthorized('Incorrect email or password');
  if (user.status !== 'active') throw forbidden('This account has been suspended');
  return { token: signToken(user), user: publicUser(user) };
}
