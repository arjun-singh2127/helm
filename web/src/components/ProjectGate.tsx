import type { ReactNode } from 'react';
import { useAppState } from '../app/AppStateContext';
import { useProject } from '../api/queries';
import { EmptyState } from './ui';

// Renders children only when a project is selected and loaded.
// Provides the loaded project + role via a render prop.
export function ProjectGate({
  children,
}: {
  children: (ctx: {
    project: NonNullable<ReturnType<typeof useProject>['data']>['project'];
    role: string;
  }) => ReactNode;
}) {
  const { projectId } = useAppState();
  const { data, isLoading, error } = useProject(projectId ?? undefined);

  if (!projectId) {
    return (
      <EmptyState
        title="No project selected"
        hint="Pick a project from the Project dropdown above, or create one on the Dashboard."
      />
    );
  }
  if (isLoading) return <div className="loading-row">Loading project...</div>;
  if (error || !data) return <EmptyState title="Could not load project" />;

  return <>{children({ project: data.project, role: data.role })}</>;
}
