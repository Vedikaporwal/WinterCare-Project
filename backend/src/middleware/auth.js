import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { repo } from '../repositories/index.js';
import { unauthorized, forbidden } from '../utils/errors.js';
import { asyncHandler } from '../utils/asyncHandler.js';

export const signToken = (user) =>
  jwt.sign({ sub: user.id, role: user.role }, env.jwtSecret, { expiresIn: env.jwtExpiresIn });

// Verifies the JWT, then reloads the user so suspended/deleted accounts lose access immediately.
export const authenticate = asyncHandler(async (req, _res, next) => {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : null;
  if (!token) throw unauthorized();
  let payload;
  try { payload = jwt.verify(token, env.jwtSecret); } catch { throw unauthorized('Session expired or invalid'); }
  const user = await repo.get('users', payload.sub);
  if (!user) throw unauthorized('Account no longer exists');
  if (user.status !== 'active') throw forbidden('This account has been suspended');
  req.user = user;
  next();
});

// Server-side role-based authorization (frontend route guards are only UX).
export const requireRole = (...roles) => (req, _res, next) =>
  roles.includes(req.user?.role) ? next() : next(forbidden('Your role cannot access this resource'));
