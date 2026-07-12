import { Router } from 'express';
import { prisma } from '../prisma.js';
import { asyncHandler, badRequest, forbidden, notFound } from '../lib/http.js';
import { BUDGET_TYPES, isValid } from '../lib/enums.js';
import { loadProjectWithRole, getMembership, hasRole } from '../middleware/rbac.js';

export const budgetRouter = Router();

async function loadItem(id, userId, min) {
  const item = await prisma.budgetItem.findUnique({
    where: { id },
    include: { project: true },
  });
  if (!item) throw notFound('budget item not found');
  const membership = await getMembership(userId, item.project.workspaceId);
  if (!membership) throw forbidden('not a member of this workspace');
  if (!hasRole(membership.role, min)) throw forbidden(`requires ${min} role or higher`);
  return item;
}

function num(value, field) {
  const n = Number(value);
  if (Number.isNaN(n)) throw badRequest(`invalid ${field}`);
  return n;
}

budgetRouter.get(
  '/projects/:projectId/budget-items',
  loadProjectWithRole('viewer'),
  asyncHandler(async (req, res) => {
    const items = await prisma.budgetItem.findMany({
      where: { projectId: req.project.id },
      orderBy: { createdAt: 'asc' },
    });
    res.json({ budgetItems: items });
  })
);

budgetRouter.post(
  '/projects/:projectId/budget-items',
  loadProjectWithRole('member'),
  asyncHandler(async (req, res) => {
    const {
      label,
      category = 'General',
      type = 'expense',
      plannedAmount = 0,
      actualAmount = 0,
      date,
    } = req.body || {};
    if (!label || typeof label !== 'string') throw badRequest('label required');
    if (!isValid(BUDGET_TYPES, type)) throw badRequest('invalid type');

    const item = await prisma.budgetItem.create({
      data: {
        projectId: req.project.id,
        label: label.trim(),
        category: String(category || 'General'),
        type,
        plannedAmount: num(plannedAmount, 'plannedAmount'),
        actualAmount: num(actualAmount, 'actualAmount'),
        date: date ? new Date(date) : null,
      },
    });
    res.status(201).json({ budgetItem: item });
  })
);

budgetRouter.patch(
  '/budget-items/:itemId',
  asyncHandler(async (req, res) => {
    const existing = await loadItem(req.params.itemId, req.userId, 'member');
    const { label, category, type, plannedAmount, actualAmount, date } = req.body || {};
    const data = {};
    if (label !== undefined) {
      if (!label) throw badRequest('invalid label');
      data.label = String(label).trim();
    }
    if (category !== undefined) data.category = String(category || 'General');
    if (type !== undefined) {
      if (!isValid(BUDGET_TYPES, type)) throw badRequest('invalid type');
      data.type = type;
    }
    if (plannedAmount !== undefined) data.plannedAmount = num(plannedAmount, 'plannedAmount');
    if (actualAmount !== undefined) data.actualAmount = num(actualAmount, 'actualAmount');
    if (date !== undefined) data.date = date ? new Date(date) : null;

    const item = await prisma.budgetItem.update({ where: { id: existing.id }, data });
    res.json({ budgetItem: item });
  })
);

budgetRouter.delete(
  '/budget-items/:itemId',
  asyncHandler(async (req, res) => {
    const existing = await loadItem(req.params.itemId, req.userId, 'member');
    await prisma.budgetItem.delete({ where: { id: existing.id } });
    res.status(204).end();
  })
);
