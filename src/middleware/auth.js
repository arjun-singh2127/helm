import { verifyToken } from '../lib/auth.js';
import { unauthorized } from '../lib/http.js';

// Populates req.userId from a Bearer token, or rejects with 401.
export function requireAuth(req, _res, next) {
  const header = req.headers.authorization || '';
  const [scheme, token] = header.split(' ');
  if (scheme !== 'Bearer' || !token) {
    return next(unauthorized('missing bearer token'));
  }
  const userId = verifyToken(token);
  if (!userId) {
    return next(unauthorized('invalid or expired token'));
  }
  req.userId = userId;
  next();
}
