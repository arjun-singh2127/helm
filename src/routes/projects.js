import { Router } from 'express';
import { prisma } from '../prisma.js';
import { asyncHandler, badRequest } from '../lib/http.js';
import { PROJECT_STATUSES, isValid } from '../lib/enums.js';
import { requireWorkspaceRole, loadProjectWithRole } from '../middleware/rbac.js';

export const projectsRouter = Router();

function parseDate(value, field) {
  if (value === undefined || value === null || value === '') return null;
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) throw badRequest(`invalid ${field}`);
  return d;
}

// List projects in a workspace.
projectsRouter.get(
  '/workspaces/:workspaceId/projects',
  requireWorkspaceRole('viewer'),
  asyncHandler(async (req, res) => {
    const projects = await prisma.project.findMany({
      where: { workspaceId: req.workspaceId },
      include: { _count: { select: { tasks: true, milestones: true } } },
      orderBy: { createdAt: 'desc' },
    });
    res.json({ projects });
  })
);

// Create a project.
projectsRouter.post(
  '/workspaces/:workspaceId/projects',
  requireWorkspaceRole('member'),
  asyncHandler(async (req, res) => {
    const { name, description = '', status = 'planning', startDate, endDate } =
      req.body || {};
    if (!name || typeof name !== 'string') throw badRequest('name required');
    if (!isValid(PROJECT_STATUSES, status)) throw badRequest('invalid status');

    const project = await prisma.project.create({
      data: {
        workspaceId: req.workspaceId,
        name: name.trim(),
        description: String(description || ''),
        status,
        startDate: parseDate(startDate, 'startDate'),
        endDate: parseDate(endDate, 'endDate'),
      },
    });
    res.status(201).json({ project });
  })
);

// Project detail with related data.
projectsRouter.get(
  '/projects/:projectId',
  loadProjectWithRole('viewer'),
  asyncHandler(async (req, res) => {
    const project = await prisma.project.findUnique({
      where: { id: req.project.id },
      include: {
        tasks: {
          include: { assignee: { select: { id: true, name: true, email: true } } },
          orderBy: [{ order: 'asc' }, { createdAt: 'asc' }],
        },
        milestones: { orderBy: { date: 'asc' } },
        budgetItems: { orderBy: { createdAt: 'asc' } },
        notes: {
          include: { author: { select: { id: true, name: true } } },
          orderBy: { createdAt: 'desc' },
        },
        suggestions: { orderBy: { createdAt: 'desc' } },
        capital: true,
      },
    });
    res.json({ project, role: req.membership.role });
  })
);

// Update a project.
projectsRouter.patch(
  '/projects/:projectId',
  loadProjectWithRole('member'),
  asyncHandler(async (req, res) => {
    const { name, description, status, startDate, endDate } = req.body || {};
    const data = {};
    if (name !== undefined) {
      if (!name) throw badRequest('invalid name');
      data.name = String(name).trim();
    }
    if (description !== undefined) data.description = String(description || '');
    if (status !== undefined) {
      if (!isValid(PROJECT_STATUSES, status)) throw badRequest('invalid status');
      data.status = status;
    }
    if (startDate !== undefined) data.startDate = parseDate(startDate, 'startDate');
    if (endDate !== undefined) data.endDate = parseDate(endDate, 'endDate');

    const project = await prisma.project.update({
      where: { id: req.project.id },
      data,
    });
    res.json({ project });
  })
);

// Delete a project (admin+).
projectsRouter.delete(
  '/projects/:projectId',
  loadProjectWithRole('admin'),
  asyncHandler(async (req, res) => {
    await prisma.project.delete({ where: { id: req.project.id } });
    res.status(204).end();
  })
);
