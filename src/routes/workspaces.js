import { Router } from 'express';
import { prisma } from '../prisma.js';
import { asyncHandler, badRequest, forbidden, notFound } from '../lib/http.js';
import { WORKSPACE_TYPES, ROLES, isValid } from '../lib/enums.js';
import { requireWorkspaceRole } from '../middleware/rbac.js';

export const workspacesRouter = Router();

// List workspaces the caller belongs to.
workspacesRouter.get(
  '/',
  asyncHandler(async (req, res) => {
    const memberships = await prisma.membership.findMany({
      where: { userId: req.userId },
      include: {
        workspace: {
          include: { _count: { select: { projects: true, memberships: true } } },
        },
      },
      orderBy: { createdAt: 'asc' },
    });
    res.json({
      workspaces: memberships.map((m) => ({
        ...m.workspace,
        role: m.role,
      })),
    });
  })
);

// Create a new workspace (caller becomes owner).
workspacesRouter.post(
  '/',
  asyncHandler(async (req, res) => {
    const { name, type = 'corporate' } = req.body || {};
    if (!name || typeof name !== 'string') throw badRequest('name required');
    if (!isValid(WORKSPACE_TYPES, type)) throw badRequest('invalid workspace type');

    const workspace = await prisma.workspace.create({
      data: {
        name: name.trim(),
        type,
        memberships: { create: { userId: req.userId, role: 'owner' } },
      },
    });
    res.status(201).json({ workspace: { ...workspace, role: 'owner' } });
  })
);

// Workspace detail with members.
workspacesRouter.get(
  '/:workspaceId',
  requireWorkspaceRole('viewer'),
  asyncHandler(async (req, res) => {
    const workspace = await prisma.workspace.findUnique({
      where: { id: req.workspaceId },
      include: {
        memberships: {
          include: { user: { select: { id: true, name: true, email: true } } },
          orderBy: { createdAt: 'asc' },
        },
        _count: { select: { projects: true } },
      },
    });
    if (!workspace) throw notFound('workspace not found');
    res.json({ workspace, role: req.membership.role });
  })
);

// Update workspace settings (admin+).
workspacesRouter.patch(
  '/:workspaceId',
  requireWorkspaceRole('admin'),
  asyncHandler(async (req, res) => {
    const { name, type } = req.body || {};
    const data = {};
    if (name !== undefined) {
      if (!name || typeof name !== 'string') throw badRequest('invalid name');
      data.name = name.trim();
    }
    if (type !== undefined) {
      if (!isValid(WORKSPACE_TYPES, type)) throw badRequest('invalid workspace type');
      data.type = type;
    }
    const workspace = await prisma.workspace.update({
      where: { id: req.workspaceId },
      data,
    });
    res.json({ workspace });
  })
);

// Delete a workspace (owner only).
workspacesRouter.delete(
  '/:workspaceId',
  requireWorkspaceRole('owner'),
  asyncHandler(async (req, res) => {
    await prisma.workspace.delete({ where: { id: req.workspaceId } });
    res.status(204).end();
  })
);

// List members.
workspacesRouter.get(
  '/:workspaceId/members',
  requireWorkspaceRole('viewer'),
  asyncHandler(async (req, res) => {
    const members = await prisma.membership.findMany({
      where: { workspaceId: req.workspaceId },
      include: { user: { select: { id: true, name: true, email: true } } },
      orderBy: { createdAt: 'asc' },
    });
    res.json({ members });
  })
);

// Add an existing user as a member by email (admin+).
workspacesRouter.post(
  '/:workspaceId/members',
  requireWorkspaceRole('admin'),
  asyncHandler(async (req, res) => {
    const { email, role = 'member' } = req.body || {};
    if (!email) throw badRequest('email required');
    if (!isValid(ROLES, role)) throw badRequest('invalid role');

    const user = await prisma.user.findUnique({ where: { email } });
    if (!user) throw notFound('no user with that email (they must register first)');

    const existing = await prisma.membership.findUnique({
      where: { userId_workspaceId: { userId: user.id, workspaceId: req.workspaceId } },
    });
    if (existing) throw badRequest('user is already a member');

    const membership = await prisma.membership.create({
      data: { userId: user.id, workspaceId: req.workspaceId, role },
      include: { user: { select: { id: true, name: true, email: true } } },
    });
    res.status(201).json({ member: membership });
  })
);

// Change a member's role (admin+). Cannot remove the last owner.
workspacesRouter.patch(
  '/:workspaceId/members/:membershipId',
  requireWorkspaceRole('admin'),
  asyncHandler(async (req, res) => {
    const { role } = req.body || {};
    if (!isValid(ROLES, role)) throw badRequest('invalid role');

    const target = await prisma.membership.findFirst({
      where: { id: req.params.membershipId, workspaceId: req.workspaceId },
    });
    if (!target) throw notFound('member not found');

    if (target.role === 'owner' && role !== 'owner') {
      const owners = await prisma.membership.count({
        where: { workspaceId: req.workspaceId, role: 'owner' },
      });
      if (owners <= 1) throw forbidden('cannot demote the last owner');
    }

    const membership = await prisma.membership.update({
      where: { id: target.id },
      data: { role },
      include: { user: { select: { id: true, name: true, email: true } } },
    });
    res.json({ member: membership });
  })
);

// Remove a member (admin+). Cannot remove the last owner.
workspacesRouter.delete(
  '/:workspaceId/members/:membershipId',
  requireWorkspaceRole('admin'),
  asyncHandler(async (req, res) => {
    const target = await prisma.membership.findFirst({
      where: { id: req.params.membershipId, workspaceId: req.workspaceId },
    });
    if (!target) throw notFound('member not found');

    if (target.role === 'owner') {
      const owners = await prisma.membership.count({
        where: { workspaceId: req.workspaceId, role: 'owner' },
      });
      if (owners <= 1) throw forbidden('cannot remove the last owner');
    }

    await prisma.membership.delete({ where: { id: target.id } });
    res.status(204).end();
  })
);
