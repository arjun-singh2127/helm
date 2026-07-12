import { prisma } from '../prisma.js';
import { ROLE_RANK } from '../lib/enums.js';
import { asyncHandler, forbidden, notFound } from '../lib/http.js';

export async function getMembership(userId, workspaceId) {
  return prisma.membership.findUnique({
    where: { userId_workspaceId: { userId, workspaceId } },
  });
}

export function hasRole(role, min) {
  return (ROLE_RANK[role] ?? -1) >= (ROLE_RANK[min] ?? 99);
}

// Requires the caller to be a member of req.params.workspaceId with at least
// `min` role. Sets req.membership and req.workspaceId.
export function requireWorkspaceRole(min = 'viewer') {
  return asyncHandler(async (req, _res, next) => {
    const workspaceId = req.params.workspaceId;
    const membership = await getMembership(req.userId, workspaceId);
    if (!membership) throw forbidden('not a member of this workspace');
    if (!hasRole(membership.role, min)) {
      throw forbidden(`requires ${min} role or higher`);
    }
    req.membership = membership;
    req.workspaceId = workspaceId;
    next();
  });
}

// Loads a project by req.params.projectId, verifies membership in its
// workspace, and enforces a minimum role. Sets req.project, req.membership,
// req.workspaceId.
export function loadProjectWithRole(min = 'viewer') {
  return asyncHandler(async (req, _res, next) => {
    const project = await prisma.project.findUnique({
      where: { id: req.params.projectId },
    });
    if (!project) throw notFound('project not found');

    const membership = await getMembership(req.userId, project.workspaceId);
    if (!membership) throw forbidden('not a member of this workspace');
    if (!hasRole(membership.role, min)) {
      throw forbidden(`requires ${min} role or higher`);
    }
    req.project = project;
    req.membership = membership;
    req.workspaceId = project.workspaceId;
    next();
  });
}
