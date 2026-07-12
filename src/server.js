import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { requireAuth } from './middleware/auth.js';
import { errorHandler, notFound } from './lib/http.js';
import { authRouter } from './routes/auth.js';
import { workspacesRouter } from './routes/workspaces.js';
import { projectsRouter } from './routes/projects.js';
import { tasksRouter } from './routes/tasks.js';
import { milestonesRouter } from './routes/milestones.js';
import { budgetRouter } from './routes/budget.js';
import { capitalRouter } from './routes/capital.js';
import { suggestionsRouter } from './routes/suggestions.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

export const app = express();

app.use(express.json());

app.get('/health', (_req, res) => res.json({ ok: true }));

// Public auth endpoints.
app.use('/api/auth', authRouter);

// Everything below requires a valid token.
app.use('/api', requireAuth);
app.use('/api/workspaces', workspacesRouter);
app.use('/api', projectsRouter);
app.use('/api', tasksRouter);
app.use('/api', milestonesRouter);
app.use('/api', budgetRouter);
app.use('/api', capitalRouter);
app.use('/api', suggestionsRouter);

// Unknown API routes return JSON (never the SPA shell).
app.use('/api', (_req, _res, next) => next(notFound()));

// Serve the built frontend if it exists (production single-service deploy).
const webDist = path.resolve(__dirname, '..', 'web', 'dist');
if (fs.existsSync(webDist)) {
  app.use(express.static(webDist));
  app.get('*', (_req, res) => res.sendFile(path.join(webDist, 'index.html')));
}

app.use(errorHandler);
