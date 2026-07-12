import { Router } from 'express';
import { prisma } from '../prisma.js';
import { asyncHandler } from '../lib/http.js';
import { loadProjectWithRole } from '../middleware/rbac.js';
import { generateSuggestions } from '../services/ai.js';

export const suggestionsRouter = Router();

// List cached suggestions for a project.
suggestionsRouter.get(
  '/projects/:projectId/suggestions',
  loadProjectWithRole('viewer'),
  asyncHandler(async (req, res) => {
    const suggestions = await prisma.suggestion.findMany({
      where: { projectId: req.project.id },
      orderBy: { createdAt: 'desc' },
    });
    res.json({ suggestions });
  })
);

// Generate fresh suggestions and replace the cached set.
suggestionsRouter.post(
  '/projects/:projectId/suggestions',
  loadProjectWithRole('member'),
  asyncHandler(async (req, res) => {
    const [tasks, milestones, budgetItems, capital] = await Promise.all([
      prisma.task.findMany({ where: { projectId: req.project.id } }),
      prisma.milestone.findMany({ where: { projectId: req.project.id } }),
      prisma.budgetItem.findMany({ where: { projectId: req.project.id } }),
      prisma.capitalSource.findMany({
        where: { workspaceId: req.workspaceId },
      }),
    ]);

    const generated = await generateSuggestions(req.project, {
      tasks,
      milestones,
      budgetItems,
      capital,
    });

    // Replace the previous cached suggestions.
    await prisma.suggestion.deleteMany({ where: { projectId: req.project.id } });
    await prisma.suggestion.createMany({
      data: generated.map((s) => ({
        projectId: req.project.id,
        kind: s.kind,
        content: s.content,
        source: s.source || 'heuristic',
      })),
    });

    const suggestions = await prisma.suggestion.findMany({
      where: { projectId: req.project.id },
      orderBy: { createdAt: 'desc' },
    });
    res.status(201).json({ suggestions });
  })
);
