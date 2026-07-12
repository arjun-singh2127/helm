import { Router } from 'express';
import { prisma } from '../prisma.js';
import { asyncHandler, badRequest, forbidden, notFound } from '../lib/http.js';
import { CAPITAL_KINDS, isValid } from '../lib/enums.js';
import { requireWorkspaceRole, getMembership, hasRole } from '../middleware/rbac.js';

export const capitalRouter = Router();

async function loadSource(id, userId, min) {
  const source = await prisma.capitalSource.findUnique({ where: { id } });
  if (!source) throw notFound('capital source not found');
  const membership = await getMembership(userId, source.workspaceId);
  if (!membership) throw forbidden('not a member of this workspace');
  if (!hasRole(membership.role, min)) throw forbidden(`requires ${min} role or higher`);
  return source;
}

function num(value, field) {
  const n = Number(value);
  if (Number.isNaN(n)) throw badRequest(`invalid ${field}`);
  return n;
}

// Verify a projectId (if given) belongs to the workspace.
async function assertProjectInWorkspace(projectId, workspaceId) {
  if (!projectId) return null;
  const project = await prisma.project.findFirst({
    where: { id: projectId, workspaceId },
    select: { id: true },
  });
  if (!project) throw badRequest('project does not belong to this workspace');
  return project.id;
}

capitalRouter.get(
  '/workspaces/:workspaceId/capital',
  requireWorkspaceRole('viewer'),
  asyncHandler(async (req, res) => {
    const sources = await prisma.capitalSource.findMany({
      where: { workspaceId: req.workspaceId },
      include: { project: { select: { id: true, name: true } } },
      orderBy: { createdAt: 'asc' },
    });
    res.json({ capitalSources: sources });
  })
);

capitalRouter.post(
  '/workspaces/:workspaceId/capital',
  requireWorkspaceRole('member'),
  asyncHandler(async (req, res) => {
    const { name, kind = 'cash', amount = 0, projectId = null } = req.body || {};
    if (!name || typeof name !== 'string') throw badRequest('name required');
    if (!isValid(CAPITAL_KINDS, kind)) throw badRequest('invalid kind');
    const allocatedProject = await assertProjectInWorkspace(projectId, req.workspaceId);

    const source = await prisma.capitalSource.create({
      data: {
        workspaceId: req.workspaceId,
        name: name.trim(),
        kind,
        amount: num(amount, 'amount'),
        projectId: allocatedProject,
      },
      include: { project: { select: { id: true, name: true } } },
    });
    res.status(201).json({ capitalSource: source });
  })
);

capitalRouter.patch(
  '/capital/:sourceId',
  asyncHandler(async (req, res) => {
    const existing = await loadSource(req.params.sourceId, req.userId, 'member');
    const { name, kind, amount, projectId } = req.body || {};
    const data = {};
    if (name !== undefined) {
      if (!name) throw badRequest('invalid name');
      data.name = String(name).trim();
    }
    if (kind !== undefined) {
      if (!isValid(CAPITAL_KINDS, kind)) throw badRequest('invalid kind');
      data.kind = kind;
    }
    if (amount !== undefined) data.amount = num(amount, 'amount');
    if (projectId !== undefined) {
      data.projectId = projectId
        ? await assertProjectInWorkspace(projectId, existing.workspaceId)
        : null;
    }
    const source = await prisma.capitalSource.update({
      where: { id: existing.id },
      data,
      include: { project: { select: { id: true, name: true } } },
    });
    res.json({ capitalSource: source });
  })
);

capitalRouter.delete(
  '/capital/:sourceId',
  asyncHandler(async (req, res) => {
    const existing = await loadSource(req.params.sourceId, req.userId, 'member');
    await prisma.capitalSource.delete({ where: { id: existing.id } });
    res.status(204).end();
  })
);
