import { Router } from 'express';
import { prisma } from '../prisma.js';
import { asyncHandler, badRequest, forbidden, notFound } from '../lib/http.js';
import { MILESTONE_STATUSES, isValid } from '../lib/enums.js';
import { loadProjectWithRole, getMembership, hasRole } from '../middleware/rbac.js';

export const milestonesRouter = Router();

async function loadMilestone(id, userId, min) {
  const milestone = await prisma.milestone.findUnique({
    where: { id },
    include: { project: true },
  });
  if (!milestone) throw notFound('milestone not found');
  const membership = await getMembership(userId, milestone.project.workspaceId);
  if (!membership) throw forbidden('not a member of this workspace');
  if (!hasRole(membership.role, min)) throw forbidden(`requires ${min} role or higher`);
  return milestone;
}

function parseDate(value) {
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) throw badRequest('invalid date');
  return d;
}

milestonesRouter.get(
  '/projects/:projectId/milestones',
  loadProjectWithRole('viewer'),
  asyncHandler(async (req, res) => {
    const milestones = await prisma.milestone.findMany({
      where: { projectId: req.project.id },
      orderBy: { date: 'asc' },
    });
    res.json({ milestones });
  })
);

milestonesRouter.post(
  '/projects/:projectId/milestones',
  loadProjectWithRole('member'),
  asyncHandler(async (req, res) => {
    const { title, date, status = 'upcoming' } = req.body || {};
    if (!title || typeof title !== 'string') throw badRequest('title required');
    if (!date) throw badRequest('date required');
    if (!isValid(MILESTONE_STATUSES, status)) throw badRequest('invalid status');

    const milestone = await prisma.milestone.create({
      data: {
        projectId: req.project.id,
        title: title.trim(),
        date: parseDate(date),
        status,
      },
    });
    res.status(201).json({ milestone });
  })
);

milestonesRouter.patch(
  '/milestones/:milestoneId',
  asyncHandler(async (req, res) => {
    const existing = await loadMilestone(req.params.milestoneId, req.userId, 'member');
    const { title, date, status } = req.body || {};
    const data = {};
    if (title !== undefined) {
      if (!title) throw badRequest('invalid title');
      data.title = String(title).trim();
    }
    if (date !== undefined) data.date = parseDate(date);
    if (status !== undefined) {
      if (!isValid(MILESTONE_STATUSES, status)) throw badRequest('invalid status');
      data.status = status;
    }
    const milestone = await prisma.milestone.update({ where: { id: existing.id }, data });
    res.json({ milestone });
  })
);

milestonesRouter.delete(
  '/milestones/:milestoneId',
  asyncHandler(async (req, res) => {
    const existing = await loadMilestone(req.params.milestoneId, req.userId, 'member');
    await prisma.milestone.delete({ where: { id: existing.id } });
    res.status(204).end();
  })
);
