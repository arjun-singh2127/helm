export type Role = 'viewer' | 'member' | 'admin' | 'owner';
export type WorkspaceType = 'personal' | 'corporate';

export interface User {
  id: string;
  email: string;
  name: string;
  createdAt?: string;
}

export interface Workspace {
  id: string;
  name: string;
  type: WorkspaceType;
  role?: Role;
  createdAt?: string;
  _count?: { projects?: number; memberships?: number };
}

export interface Member {
  id: string;
  role: Role;
  userId: string;
  workspaceId: string;
  user: { id: string; name: string; email: string };
}

export type ProjectStatus = 'planning' | 'active' | 'on_hold' | 'done';

export interface Project {
  id: string;
  name: string;
  description: string;
  status: ProjectStatus;
  startDate: string | null;
  endDate: string | null;
  workspaceId: string;
  createdAt: string;
  _count?: { tasks?: number; milestones?: number };
}

export type TaskStatus = 'todo' | 'doing' | 'done';
export type TaskPriority = 'low' | 'medium' | 'high';

export interface Task {
  id: string;
  title: string;
  description: string;
  status: TaskStatus;
  priority: TaskPriority;
  completed: boolean;
  order: number;
  dueDate: string | null;
  projectId: string;
  assigneeId: string | null;
  assignee?: { id: string; name: string; email: string } | null;
  dependsOn?: { id: string; title: string }[];
}

export type MilestoneStatus = 'upcoming' | 'at_risk' | 'done';

export interface Milestone {
  id: string;
  title: string;
  date: string;
  status: MilestoneStatus;
  projectId: string;
}

export type BudgetType = 'expense' | 'income';

export interface BudgetItem {
  id: string;
  category: string;
  label: string;
  type: BudgetType;
  plannedAmount: number;
  actualAmount: number;
  date: string | null;
  projectId: string;
}

export type CapitalKind = 'equity' | 'loan' | 'grant' | 'cash';

export interface CapitalSource {
  id: string;
  name: string;
  kind: CapitalKind;
  amount: number;
  workspaceId: string;
  projectId: string | null;
  project?: { id: string; name: string } | null;
}

export type SuggestionKind = 'next_steps' | 'risks' | 'budget' | 'capital';

export interface Suggestion {
  id: string;
  kind: SuggestionKind;
  content: string;
  source: 'ai' | 'heuristic';
  createdAt: string;
  projectId: string;
}
