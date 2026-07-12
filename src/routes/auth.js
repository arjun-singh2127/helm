import { Router } from 'express';
import { prisma } from '../prisma.js';
import {
  hashPassword,
  verifyPassword,
  signToken,
  publicUser,
} from '../lib/auth.js';
import { asyncHandler, badRequest, unauthorized } from '../lib/http.js';
import { requireAuth } from '../middleware/auth.js';

export const authRouter = Router();

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

authRouter.post(
  '/register',
  asyncHandler(async (req, res) => {
    const { email, name, password } = req.body || {};
    if (!email || !EMAIL_RE.test(email)) throw badRequest('valid email required');
    if (!name || typeof name !== 'string') throw badRequest('name required');
    if (!password || password.length < 8) {
      throw badRequest('password must be at least 8 characters');
    }

    const existing = await prisma.user.findUnique({ where: { email } });
    if (existing) throw badRequest('email already registered');

    const passwordHash = await hashPassword(password);

    // Create the user and a personal workspace (owner) in one transaction.
    const user = await prisma.user.create({
      data: {
        email,
        name: name.trim(),
        passwordHash,
        memberships: {
          create: {
            role: 'owner',
            workspace: {
              create: { name: `${name.trim()}'s Workspace`, type: 'personal' },
            },
          },
        },
      },
    });

    const token = signToken(user.id);
    res.status(201).json({ token, user: publicUser(user) });
  })
);

authRouter.post(
  '/login',
  asyncHandler(async (req, res) => {
    const { email, password } = req.body || {};
    if (!email || !password) throw badRequest('email and password required');

    const user = await prisma.user.findUnique({ where: { email } });
    if (!user) throw unauthorized('invalid credentials');

    const ok = await verifyPassword(password, user.passwordHash);
    if (!ok) throw unauthorized('invalid credentials');

    const token = signToken(user.id);
    res.json({ token, user: publicUser(user) });
  })
);

authRouter.get(
  '/me',
  requireAuth,
  asyncHandler(async (req, res) => {
    const user = await prisma.user.findUnique({
      where: { id: req.userId },
      include: {
        memberships: { include: { workspace: true } },
      },
    });
    if (!user) throw unauthorized();
    res.json({ user: publicUser(user), memberships: user.memberships });
  })
);
