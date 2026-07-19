import { useState } from 'react';
import { useAppState } from '../app/AppStateContext';
import { useCapital, useCreateProject, useProject, useProjects } from '../api/queries';
import { Badge, Card, EmptyState, Modal, ProgressBar } from '../components/ui';
import { hasRole, money, titleCase } from '../lib/format';
import type { Role } from '../types';

export default function DashboardPage() {
  const { workspace, workspaceId, role, setProjectId } = useAppState();
  const { data: projectsData } = useProjects(workspaceId ?? undefined);
  const { data: capitalData } = useCapital(workspaceId ?? undefined);
  const createProject = useCreateProject(workspaceId ?? '');
  const [showCreate, setShowCreate] = useState(false);
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');

  function closeCreate() {
    setShowCreate(false);
    setName('');
    setDescription('');
  }

  const projects = projectsData?.projects ?? [];
  const capital = capitalData?.capitalSources ?? [];
  const totalCapital = capital.reduce((s, c) => s + c.amount, 0);
  const activeCount = projects.filter((p) => p.status === 'active').length;
  const canCreate = hasRole(role as Role, 'member');

  async function onCreate(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim()) return;
    const res = await createProject.mutateAsync({ name, description, status: 'planning' });
    closeCreate();
    setProjectId(res.project.id);
  }

  return (
    <div className="page">
      <div className="page-head">
        <div>
          <h1 className="page-title">{workspace?.name ?? 'Dashboard'}</h1>
          <p className="page-sub">
            {workspace?.type === 'personal' ? 'Personal workspace' : 'Team workspace'}
          </p>
        </div>
        {canCreate && (
          <button className="btn btn-primary" onClick={() => setShowCreate(true)}>
            New project
          </button>
        )}
      </div>

      <div className="stat-grid">
        <StatCard label="Projects" value={String(projects.length)} />
        <StatCard label="Active" value={String(activeCount)} />
        <StatCard label="Total capital" value={money(totalCapital)} />
        <StatCard label="Your role" value={titleCase(role)} />
      </div>

      <Card title="Projects">
        {projects.length === 0 ? (
          <EmptyState
            title="No projects yet"
            hint={canCreate ? 'Create your first project to get started.' : undefined}
          />
        ) : (
          <div className="project-list">
            {projects.map((p) => {
              const total = p._count?.tasks ?? 0;
              return (
                <button
                  key={p.id}
                  className="project-row"
                  onClick={() => setProjectId(p.id)}
                >
                  <div className="project-row-main">
                    <span className="project-row-name">{p.name}</span>
                    <Badge tone={statusTone(p.status)}>{titleCase(p.status)}</Badge>
                  </div>
                  <div className="project-row-meta">
                    <span>{total} tasks</span>
                    <span>{p._count?.milestones ?? 0} milestones</span>
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </Card>

      <SelectedProjectSummary />

      {showCreate && (
        <Modal title="New project" onClose={closeCreate}>
          <form className="form" onSubmit={onCreate}>
            <label className="field">
              <span>Name</span>
              <input value={name} onChange={(e) => setName(e.target.value)} required />
            </label>
            <label className="field">
              <span>Description</span>
              <textarea
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                rows={3}
              />
            </label>
            <button className="btn btn-primary" disabled={createProject.isPending}>
              Create project
            </button>
          </form>
        </Modal>
      )}
    </div>
  );
}

function StatCard({ label, value }: { label: string; value: string }) {
  return (
    <div className="stat-card">
      <div className="stat-value">{value}</div>
      <div className="stat-label">{label}</div>
    </div>
  );
}

function statusTone(status: string): string {
  switch (status) {
    case 'active':
      return 'success';
    case 'on_hold':
      return 'warning';
    case 'done':
      return 'muted';
    default:
      return 'default';
  }
}

function SelectedProjectSummary() {
  const { projectId } = useAppState();
  const { data } = useProject(projectId ?? undefined);
  if (!projectId || !data) return null;
  const p = data.project;
  const doneTasks = p.tasks.filter((t) => t.completed).length;
  const pct = p.tasks.length ? Math.round((doneTasks / p.tasks.length) * 100) : 0;
  const plannedExpense = p.budgetItems
    .filter((b) => b.type === 'expense')
    .reduce((s, b) => s + b.plannedAmount, 0);
  const actualExpense = p.budgetItems
    .filter((b) => b.type === 'expense')
    .reduce((s, b) => s + b.actualAmount, 0);
  const nextMilestone = p.milestones
    .filter((m) => m.status !== 'done')
    .sort((a, b) => +new Date(a.date) - +new Date(b.date))[0];
  const topSuggestion = p.suggestions[0];

  return (
    <Card title={`Focus: ${p.name}`}>
      <div className="summary-grid">
        <div>
          <div className="summary-label">Task progress</div>
          <ProgressBar value={pct} />
          <div className="summary-detail">
            {doneTasks}/{p.tasks.length} done ({pct}%)
          </div>
        </div>
        <div>
          <div className="summary-label">Budget (spent / planned)</div>
          <div className="summary-figure">
            {money(actualExpense)} / {money(plannedExpense)}
          </div>
        </div>
        <div>
          <div className="summary-label">Next milestone</div>
          <div className="summary-figure">
            {nextMilestone ? nextMilestone.title : 'None'}
          </div>
        </div>
        <div>
          <div className="summary-label">Top AI insight</div>
          <div className="summary-detail">
            {topSuggestion ? topSuggestion.content.split('\n')[0] : 'Run AI insights to see suggestions.'}
          </div>
        </div>
      </div>
    </Card>
  );
}
