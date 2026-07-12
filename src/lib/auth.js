import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';

const DEFAULT_SECRET = 'dev-secret-change-me';

export function getJwtSecret() {
  return process.env.JWT_SECRET || DEFAULT_SECRET;
}

export async function hashPassword(plain) {
  return bcrypt.hash(plain, 10);
}

export async function verifyPassword(plain, hash) {
  return bcrypt.compare(plain, hash);
}

export function signToken(userId) {
  return jwt.sign({ sub: userId }, getJwtSecret(), { expiresIn: '7d' });
}

export function verifyToken(token) {
  try {
    const payload = jwt.verify(token, getJwtSecret());
    return payload.sub || null;
  } catch {
    return null;
  }
}

export function publicUser(user) {
  if (!user) return null;
  const { passwordHash, ...rest } = user;
  return rest;
}
