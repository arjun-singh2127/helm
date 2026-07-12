import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from './client';
import type {
  BudgetItem,
  CapitalSource,
  Member,
  Milestone,
  Project,
  Suggestion,
  Task,
  User,
  Workspace,
} from '../types';

/* ------------------------------- Auth ------------------------------- */

export function useMe() {
  return useQuery({
    queryKey: ['me'],
    queryFn: () => api<{ user: User; memberships: any[] }>('/auth/me'),
  });
}

/* ---------------------------- Workspaces ---------------------------- */

export function useWorkspaces() {
  return useQuery({
    queryKey: ['workspaces'],
    queryFn: () => api<{ workspaces: Workspace[] }>('/workspaces'),
  });
}

export function useWorkspace(workspaceId?: string) {
  return useQuery({
    queryKey: ['workspace', workspaceId],
    enabled: !!workspaceId,
    queryFn: () =>
      api<{ workspace: Workspace & { memberships: Member[] }; role: string }>(
        `/workspaces/${workspaceId}`
      ),
  });
}

export function useCreateWorkspace() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: { name: string; type: string }) =>
      api<{ workspace: Workspace }>('/workspaces', { method: 'POST', body }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['workspaces'] }),
  });
}

export function useUpdateWorkspace(workspaceId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: Partial<{ name: string; type: string }>) =>
      api(`/workspaces/${workspaceId}`, { method: 'PATCH', body }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['workspaces'] });
      qc.invalidateQueries({ queryKey: ['workspace', workspaceId] });
    },
  });
}

/* ------------------------------ Members ----------------------------- */

export function useAddMember(workspaceId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: { email: string; role: string }) =>
      api(`/workspaces/${workspaceId}/members`, { method: 'POST', body }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['workspace', workspaceId] }),
  });
}

export function useUpdateMember(workspaceId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, role }: { id: string; role: string }) =>
      api(`/workspaces/${workspaceId}/members/${id}`, { method: 'PATCH', body: { role } }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['workspace', workspaceId] }),
  });
}

export function useRemoveMember(workspaceId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) =>
      api(`/workspaces/${workspaceId}/members/${id}`, { method: 'DELETE' }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['workspace', workspaceId] }),
  });
}

/* ----------------------------- Projects ----------------------------- */

export function useProjects(workspaceId?: string) {
  return useQuery({
    queryKey: ['projects', workspaceId],
    enabled: !!workspaceId,
    queryFn: () => api<{ projects: Project[] }>(`/workspaces/${workspaceId}/projects`),
  });
}

export function useProject(projectId?: string) {
  return useQuery({
    queryKey: ['project', projectId],
    enabled: !!projectId,
    queryFn: () =>
      api<{
        project: Project & {
          tasks: Task[];
          milestones: Milestone[];
          budgetItems: BudgetItem[];
          suggestions: Suggestion[];
          capital: CapitalSource[];
          notes: any[];
        };
        role: string;
      }>(`/projects/${projectId}`),
  });
}

export function useCreateProject(workspaceId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: Record<string, unknown>) =>
      api<{ project: Project }>(`/workspaces/${workspaceId}/projects`, {
        method: 'POST',
        body,
      }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['projects', workspaceId] }),
  });
}

export function useUpdateProject(projectId: string, workspaceId?: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: Record<string, unknown>) =>
      api(`/projects/${projectId}`, { method: 'PATCH', body }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['project', projectId] });
      if (workspaceId) qc.invalidateQueries({ queryKey: ['projects', workspaceId] });
    },
  });
}

export function useDeleteProject(workspaceId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (projectId: string) => api(`/projects/${projectId}`, { method: 'DELETE' }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['projects', workspaceId] }),
  });
}

/* ------------------------------- Tasks ------------------------------ */

function invalidateProject(qc: ReturnType<typeof useQueryClient>, projectId: string) {
  qc.invalidateQueries({ queryKey: ['project', projectId] });
  qc.invalidateQueries({ queryKey: ['tasks', projectId] });
}

export function useTasks(projectId?: string) {
  return useQuery({
    queryKey: ['tasks', projectId],
    enabled: !!projectId,
    queryFn: () => api<{ tasks: Task[] }>(`/projects/${projectId}/tasks`),
  });
}

export function useCreateTask(projectId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: Record<string, unknown>) =>
      api<{ task: Task }>(`/projects/${projectId}/tasks`, { method: 'POST', body }),
    onSuccess: () => invalidateProject(qc, projectId),
  });
}

export function useUpdateTask(projectId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, ...body }: { id: string } & Record<string, unknown>) =>
      api<{ task: Task }>(`/tasks/${id}`, { method: 'PATCH', body }),
    onSuccess: () => invalidateProject(qc, projectId),
  });
}

export function useDeleteTask(projectId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => api(`/tasks/${id}`, { method: 'DELETE' }),
    onSuccess: () => invalidateProject(qc, projectId),
  });
}

/* ---------------------------- Milestones ---------------------------- */

export function useCreateMilestone(projectId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: Record<string, unknown>) =>
      api(`/projects/${projectId}/milestones`, { method: 'POST', body }),
    onSuccess: () => invalidateProject(qc, projectId),
  });
}

export function useUpdateMilestone(projectId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, ...body }: { id: string } & Record<string, unknown>) =>
      api(`/milestones/${id}`, { method: 'PATCH', body }),
    onSuccess: () => invalidateProject(qc, projectId),
  });
}

export function useDeleteMilestone(projectId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => api(`/milestones/${id}`, { method: 'DELETE' }),
    onSuccess: () => invalidateProject(qc, projectId),
  });
}

/* ------------------------------ Budget ------------------------------ */

export function useCreateBudgetItem(projectId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: Record<string, unknown>) =>
      api(`/projects/${projectId}/budget-items`, { method: 'POST', body }),
    onSuccess: () => invalidateProject(qc, projectId),
  });
}

export function useUpdateBudgetItem(projectId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, ...body }: { id: string } & Record<string, unknown>) =>
      api(`/budget-items/${id}`, { method: 'PATCH', body }),
    onSuccess: () => invalidateProject(qc, projectId),
  });
}

export function useDeleteBudgetItem(projectId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => api(`/budget-items/${id}`, { method: 'DELETE' }),
    onSuccess: () => invalidateProject(qc, projectId),
  });
}

/* ------------------------------ Capital ----------------------------- */

export function useCapital(workspaceId?: string) {
  return useQuery({
    queryKey: ['capital', workspaceId],
    enabled: !!workspaceId,
    queryFn: () =>
      api<{ capitalSources: CapitalSource[] }>(`/workspaces/${workspaceId}/capital`),
  });
}

export function useCreateCapital(workspaceId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: Record<string, unknown>) =>
      api(`/workspaces/${workspaceId}/capital`, { method: 'POST', body }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['capital', workspaceId] }),
  });
}

export function useUpdateCapital(workspaceId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, ...body }: { id: string } & Record<string, unknown>) =>
      api(`/capital/${id}`, { method: 'PATCH', body }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['capital', workspaceId] }),
  });
}

export function useDeleteCapital(workspaceId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => api(`/capital/${id}`, { method: 'DELETE' }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['capital', workspaceId] }),
  });
}

/* ---------------------------- Suggestions --------------------------- */

export function useGenerateSuggestions(projectId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: () =>
      api<{ suggestions: Suggestion[] }>(`/projects/${projectId}/suggestions`, {
        method: 'POST',
      }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['project', projectId] }),
  });
}
