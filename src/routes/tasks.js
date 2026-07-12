import { Router } from 'express';
import { prisma } from '../prisma.js';
import { asyncHandler, badRequest, forbidden, notFound } from '../lib/http.js';
import { TASK_STATUSES, TASK_PRIORITIES, isValid } from '../lib/enums.js';
import {
  loadProjectWithRole,
  getMembership,
  hasRole,
} from '../middleware/rbac.js';

export const tasksRouter = Router();

async function loadTask(taskId, userId, min) {
  const task = await prisma.task.findUnique({
    where: { id: taskId },
    include: { project: true },
  });
  if (!task) throw notFound('task not found');
  const membership = await getMembership(userId, task.project.workspaceId);
  if (!membership) throw forbidden('not a member of this workspace');
  if (!hasRole(membership.role, min)) throw forbidden(`requires ${min} role or higher`);
  return { task, membership };
}

function parseDue(value) {
  if (value === undefined || value === null || value === '') return null;
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) throw badRequest('invalid dueDate');
  return d;
}

// List tasks for a project.
tasksRouter.get(
  '/projects/:projectId/tasks',
  loadProjectWithRole('viewer'),
  asyncHandler(async (req, res) => {
    const tasks = await prisma.task.findMany({
      where: { projectId: req.project.id },
      include: {
        assignee: { select: { id: true, name: true, email: true } },
        dependsOn: { select: { id: true, title: true } },
      },
      orderBy: [{ order: 'asc' }, { createdAt: 'asc' }],
    });
    res.json({ tasks });
  })
);

// Create a task.
tasksRouter.post(
  '/projects/:projectId/tasks',
  loadProjectWithRole('member'),
  asyncHandler(async (req, res) => {
    const {
      title,
      description = '',
      status = 'todo',
      priority = 'medium',
      assigneeId = null,
      dueDate,
    } = req.body || {};
    if (!title || typeof title !== 'string') throw badRequest('title required');
    if (!isValid(TASK_STATUSES, status)) throw badRequest('invalid status');
    if (!isValid(TASK_PRIORITIES, priority)) throw badRequest('invalid priority');

    const count = await prisma.task.count({ where: { projectId: req.project.id } });
    const task = await prisma.task.create({
      data: {
        projectId: req.project.id,
        title: title.trim(),
        description: String(description || ''),
        status,
        priority,
        completed: status === 'done',
        assigneeId: assigneeId || null,
        dueDate: parseDue(dueDate),
        order: count,
      },
      include: { assignee: { select: { id: true, name: true, email: true } } },
    });
    res.status(201).json({ task });
  })
);

// Update a task.
tasksRouter.patch(
  '/tasks/:taskId',
  asyncHandler(async (req, res) => {
    const { task } = await loadTask(req.params.taskId, req.userId, 'member');
    const { title, description, status, priority, completed, assigneeId, dueDate, order, dependsOn } =
      req.body || {};

    const data = {};
    if (title !== undefined) {
      if (!title) throw badRequest('invalid title');
      data.title = String(title).trim();
    }
    if (description !== undefined) data.description = String(description || '');
    if (status !== undefined) {
      if (!isValid(TASK_STATUSES, status)) throw badRequest('invalid status');
      data.status = status;
      if (status === 'done') data.completed = true;
      if (status === 'todo' || status === 'doing') data.completed = false;
    }
    if (priority !== undefined) {
      if (!isValid(TASK_PRIORITIES, priority)) throw badRequest('invalid priority');
      data.priority = priority;
    }
    if (completed !== undefined) {
      data.completed = Boolean(completed);
      if (data.status === undefined) data.status = completed ? 'done' : 'todo';
    }
    if (assigneeId !== undefined) data.assigneeId = assigneeId || null;
    if (dueDate !== undefined) data.dueDate = parseDue(dueDate);
    if (order !== undefined) data.order = Number(order) || 0;

    if (dependsOn !== undefined) {
      if (!Array.isArray(dependsOn)) throw badRequest('dependsOn must be an array');
      // Only allow dependencies within the same project.
      const valid = await prisma.task.findMany({
        where: { id: { in: dependsOn }, projectId: task.projectId },
        select: { id: true },
      });
      data.dependsOn = { set: valid.map((t) => ({ id: t.id })) };
    }

    const updated = await prisma.task.update({
      where: { id: task.id },
      data,
      include: {
        assignee: { select: { id: true, name: true, email: true } },
        dependsOn: { select: { id: true, title: true } },
      },
    });
    res.json({ task: updated });
  })
);

// Delete a task.
tasksRouter.delete(
  '/tasks/:taskId',
  asyncHandler(async (req, res) => {
    const { task } = await loadTask(req.params.taskId, req.userId, 'member');
    await prisma.task.delete({ where: { id: task.id } });
    res.status(204).end();
  })
);
