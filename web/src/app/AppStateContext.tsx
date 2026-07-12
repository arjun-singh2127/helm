import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { useWorkspaces } from '../api/queries';
import type { Role, Workspace } from '../types';

const WS_KEY = 'helm.workspaceId';
const PROJECT_KEY = 'helm.projectId';

interface AppStateValue {
  workspaces: Workspace[];
  workspace: Workspace | null;
  workspaceId: string | null;
  setWorkspaceId: (id: string) => void;
  projectId: string | null;
  setProjectId: (id: string | null) => void;
  role: Role;
  isLoading: boolean;
}

const AppStateContext = createContext<AppStateValue | null>(null);

export function AppStateProvider({ children }: { children: ReactNode }) {
  const { data, isLoading } = useWorkspaces();
  const workspaces = data?.workspaces ?? [];

  const [workspaceId, setWorkspaceIdState] = useState<string | null>(
    localStorage.getItem(WS_KEY)
  );
  const [projectId, setProjectIdState] = useState<string | null>(
    localStorage.getItem(PROJECT_KEY)
  );

  // Default to the first workspace once loaded, or if the stored one vanished.
  useEffect(() => {
    if (workspaces.length === 0) return;
    const exists = workspaces.some((w) => w.id === workspaceId);
    if (!workspaceId || !exists) {
      setWorkspaceIdState(workspaces[0].id);
      localStorage.setItem(WS_KEY, workspaces[0].id);
    }
  }, [workspaces, workspaceId]);

  function setWorkspaceId(id: string) {
    setWorkspaceIdState(id);
    localStorage.setItem(WS_KEY, id);
    // Reset the selected project when switching workspaces.
    setProjectIdState(null);
    localStorage.removeItem(PROJECT_KEY);
  }

  function setProjectId(id: string | null) {
    setProjectIdState(id);
    if (id) localStorage.setItem(PROJECT_KEY, id);
    else localStorage.removeItem(PROJECT_KEY);
  }

  const value = useMemo<AppStateValue>(() => {
    const workspace = workspaces.find((w) => w.id === workspaceId) ?? null;
    return {
      workspaces,
      workspace,
      workspaceId,
      setWorkspaceId,
      projectId,
      setProjectId,
      role: (workspace?.role as Role) ?? 'viewer',
      isLoading,
    };
  }, [workspaces, workspaceId, projectId, isLoading]);

  return <AppStateContext.Provider value={value}>{children}</AppStateContext.Provider>;
}

export function useAppState() {
  const ctx = useContext(AppStateContext);
  if (!ctx) throw new Error('useAppState must be used within AppStateProvider');
  return ctx;
}
