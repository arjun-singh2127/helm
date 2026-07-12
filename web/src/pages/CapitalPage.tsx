import { useState } from 'react';
import { useAppState } from '../app/AppStateContext';
import { Badge, Card, EmptyState, Modal } from '../components/ui';
import {
  useCapital,
  useCreateCapital,
  useDeleteCapital,
  useProjects,
} from '../api/queries';
import { hasRole, money, titleCase } from '../lib/format';
import type { CapitalSource, Role } from '../types';

export default function CapitalPage() {
  const { workspaceId, role } = useAppState();
  const { data, isLoading } = useCapital(workspaceId ?? undefined);
  const { data: projectsData } = useProjects(workspaceId ?? undefined);
  const create = useCreateCapital(workspaceId ?? '');
  const remove = useDeleteCapital(workspaceId ?? '');
  const canEdit = hasRole(role as Role, 'member');

  const [showNew, setShowNew] = useState(false);
  const [form, setForm] = useState({ name: '', kind: 'cash', amount: '', projectId: '' });

  const sources: CapitalSource[] = data?.capitalSources ?? [];
  const projects = projectsData?.projects ?? [];
  const total = sources.reduce((s, c) => s + c.amount, 0);
  const byKind = sources.reduce<Record<string, number>>((acc, c) => {
    acc[c.kind] = (acc[c.kind] || 0) + c.amount;
    return acc;
  }, {});
  const allocated = sources.filter((c) => c.projectId).reduce((s, c) => s + c.amount, 0);

  async function addSource(e: React.FormEvent) {
    e.preventDefault();
    if (!form.name.trim()) return;
    await create.mutateAsync({
      name: form.name,
      kind: form.kind,
      amount: Number(form.amount) || 0,
      projectId: form.projectId || null,
    });
    setForm({ name: '', kind: 'cash', amount: '', projectId: '' });
    setShowNew(false);
  }

  return (
    <div className="page">
      <div className="page-head">
        <div>
          <h1 className="page-title">Capital</h1>
          <p className="page-sub">Funding sources for this workspace</p>
        </div>
        {canEdit && (
          <button className="btn btn-primary" onClick={() => setShowNew(true)}>
            New source
          </button>
        )}
      </div>

      <div className="stat-grid">
        <div className="stat-card">
          <div className="stat-value">{money(total)}</div>
          <div className="stat-label">Total capital</div>
        </div>
        <div className="stat-card">
          <div className="stat-value">{money(allocated)}</div>
          <div className="stat-label">Allocated to projects</div>
        </div>
        <div className="stat-card">
          <div className="stat-value">{money(total - allocated)}</div>
          <div className="stat-label">Unallocated</div>
        </div>
        <div className="stat-card">
          <div className="stat-value">{sources.length}</div>
          <div className="stat-label">Sources</div>
        </div>
      </div>

      <Card title="By kind">
        <div className="cat-bars">
          {Object.entries(byKind).map(([kind, amount]) => (
            <div className="cat-row" key={kind}>
              <span className="cat-name">{titleCase(kind)}</span>
              <div className="cat-bar-track">
                <div className="cat-bar actual" style={{ width: `${(amount / (total || 1)) * 100}%` }} />
              </div>
              <span className="cat-val">{money(amount)}</span>
            </div>
          ))}
          {Object.keys(byKind).length === 0 && <EmptyState title="No capital recorded" />}
        </div>
      </Card>

      <Card title="Sources">
        {isLoading ? (
          <div className="loading-row">Loading...</div>
        ) : sources.length === 0 ? (
          <EmptyState title="No capital sources" hint="Add equity, loans, grants, or cash." />
        ) : (
          <table className="table">
            <thead>
              <tr>
                <th>Name</th>
                <th>Kind</th>
                <th>Amount</th>
                <th>Allocated to</th>
                {canEdit && <th></th>}
              </tr>
            </thead>
            <tbody>
              {sources.map((c) => (
                <tr key={c.id}>
                  <td>{c.name}</td>
                  <td>
                    <Badge tone="muted">{titleCase(c.kind)}</Badge>
                  </td>
                  <td>{money(c.amount)}</td>
                  <td>{c.project?.name ?? 'Unallocated'}</td>
                  {canEdit && (
                    <td>
                      <button className="btn btn-ghost btn-sm" onClick={() => remove.mutate(c.id)}>
                        Delete
                      </button>
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </Card>

      {showNew && (
        <Modal title="New capital source" onClose={() => setShowNew(false)}>
          <form className="form" onSubmit={addSource}>
            <label className="field">
              <span>Name</span>
              <input
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                required
              />
            </label>
            <label className="field">
              <span>Kind</span>
              <select value={form.kind} onChange={(e) => setForm({ ...form, kind: e.target.value })}>
                <option value="cash">Cash</option>
                <option value="equity">Equity</option>
                <option value="loan">Loan</option>
                <option value="grant">Grant</option>
              </select>
            </label>
            <label className="field">
              <span>Amount</span>
              <input
                type="number"
                value={form.amount}
                onChange={(e) => setForm({ ...form, amount: e.target.value })}
              />
            </label>
            <label className="field">
              <span>Allocate to project (optional)</span>
              <select
                value={form.projectId}
                onChange={(e) => setForm({ ...form, projectId: e.target.value })}
              >
                <option value="">Unallocated</option>
                {projects.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
            </label>
            <button className="btn btn-primary" disabled={create.isPending}>
              Add source
            </button>
          </form>
        </Modal>
      )}
    </div>
  );
}
