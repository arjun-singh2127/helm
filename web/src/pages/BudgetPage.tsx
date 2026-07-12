import { useState } from 'react';
import { ProjectGate } from '../components/ProjectGate';
import { Card, EmptyState, Modal, ProgressBar } from '../components/ui';
import {
  useCreateBudgetItem,
  useDeleteBudgetItem,
  useUpdateBudgetItem,
} from '../api/queries';
import { hasRole, money } from '../lib/format';
import type { BudgetItem, Role } from '../types';

export default function BudgetPage() {
  return (
    <div className="page">
      <div className="page-head">
        <h1 className="page-title">Budget</h1>
      </div>
      <ProjectGate>{({ project, role }) => <Budget project={project} role={role} />}</ProjectGate>
    </div>
  );
}

function Budget({ project, role }: { project: any; role: string }) {
  const create = useCreateBudgetItem(project.id);
  const update = useUpdateBudgetItem(project.id);
  const remove = useDeleteBudgetItem(project.id);
  const canEdit = hasRole(role as Role, 'member');

  const [showNew, setShowNew] = useState(false);
  const [form, setForm] = useState({
    label: '',
    category: 'General',
    type: 'expense',
    plannedAmount: '',
    actualAmount: '',
  });

  const items: BudgetItem[] = project.budgetItems ?? [];
  const expenses = items.filter((i) => i.type === 'expense');
  const incomes = items.filter((i) => i.type === 'income');
  const plannedExpense = sum(expenses, 'plannedAmount');
  const actualExpense = sum(expenses, 'actualAmount');
  const actualIncome = sum(incomes, 'actualAmount');
  const net = actualIncome - actualExpense;
  const usedPct = plannedExpense ? Math.round((actualExpense / plannedExpense) * 100) : 0;

  const byCategory = groupByCategory(expenses);

  async function addItem(e: React.FormEvent) {
    e.preventDefault();
    if (!form.label.trim()) return;
    await create.mutateAsync({
      label: form.label,
      category: form.category || 'General',
      type: form.type,
      plannedAmount: Number(form.plannedAmount) || 0,
      actualAmount: Number(form.actualAmount) || 0,
    });
    setForm({ label: '', category: 'General', type: 'expense', plannedAmount: '', actualAmount: '' });
    setShowNew(false);
  }

  return (
    <>
      <div className="stat-grid">
        <div className="stat-card">
          <div className="stat-value">{money(plannedExpense)}</div>
          <div className="stat-label">Planned expense</div>
        </div>
        <div className="stat-card">
          <div className="stat-value">{money(actualExpense)}</div>
          <div className="stat-label">Actual expense</div>
        </div>
        <div className="stat-card">
          <div className="stat-value">{money(actualIncome)}</div>
          <div className="stat-label">Income</div>
        </div>
        <div className="stat-card">
          <div className={`stat-value ${net < 0 ? 'negative' : 'positive'}`}>{money(net)}</div>
          <div className="stat-label">Net</div>
        </div>
      </div>

      <Card title="Budget utilization">
        <ProgressBar value={usedPct} tone={usedPct > 100 ? 'danger' : 'brand'} />
        <div className="summary-detail">
          {money(actualExpense)} of {money(plannedExpense)} planned ({usedPct}%)
        </div>
        <div className="cat-bars">
          {Object.entries(byCategory).map(([cat, vals]) => {
            const maxVal = Math.max(...Object.values(byCategory).map((v) => v.planned), 1);
            return (
              <div className="cat-row" key={cat}>
                <span className="cat-name">{cat}</span>
                <div className="cat-bar-track">
                  <div
                    className="cat-bar planned"
                    style={{ width: `${(vals.planned / maxVal) * 100}%` }}
                  />
                  <div
                    className="cat-bar actual"
                    style={{ width: `${(vals.actual / maxVal) * 100}%` }}
                  />
                </div>
                <span className="cat-val">
                  {money(vals.actual)} / {money(vals.planned)}
                </span>
              </div>
            );
          })}
        </div>
      </Card>

      <Card
        title="Line items"
        actions={
          canEdit && (
            <button className="btn btn-primary" onClick={() => setShowNew(true)}>
              New item
            </button>
          )
        }
      >
        {items.length === 0 ? (
          <EmptyState title="No budget items" hint="Add planned expenses or income to track spend." />
        ) : (
          <table className="table">
            <thead>
              <tr>
                <th>Label</th>
                <th>Category</th>
                <th>Type</th>
                <th>Planned</th>
                <th>Actual</th>
                {canEdit && <th></th>}
              </tr>
            </thead>
            <tbody>
              {items.map((i) => (
                <tr key={i.id}>
                  <td>{i.label}</td>
                  <td>{i.category}</td>
                  <td>{i.type}</td>
                  <td>{money(i.plannedAmount)}</td>
                  <td>
                    {canEdit ? (
                      <input
                        className="input-inline"
                        type="number"
                        defaultValue={i.actualAmount}
                        onBlur={(e) => {
                          const v = Number(e.target.value);
                          if (v !== i.actualAmount) update.mutate({ id: i.id, actualAmount: v });
                        }}
                      />
                    ) : (
                      money(i.actualAmount)
                    )}
                  </td>
                  {canEdit && (
                    <td>
                      <button className="btn btn-ghost btn-sm" onClick={() => remove.mutate(i.id)}>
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
        <Modal title="New budget item" onClose={() => setShowNew(false)}>
          <form className="form" onSubmit={addItem}>
            <label className="field">
              <span>Label</span>
              <input
                value={form.label}
                onChange={(e) => setForm({ ...form, label: e.target.value })}
                required
              />
            </label>
            <label className="field">
              <span>Category</span>
              <input
                value={form.category}
                onChange={(e) => setForm({ ...form, category: e.target.value })}
              />
            </label>
            <label className="field">
              <span>Type</span>
              <select
                value={form.type}
                onChange={(e) => setForm({ ...form, type: e.target.value })}
              >
                <option value="expense">Expense</option>
                <option value="income">Income</option>
              </select>
            </label>
            <div className="field-grid">
              <label className="field">
                <span>Planned</span>
                <input
                  type="number"
                  value={form.plannedAmount}
                  onChange={(e) => setForm({ ...form, plannedAmount: e.target.value })}
                />
              </label>
              <label className="field">
                <span>Actual</span>
                <input
                  type="number"
                  value={form.actualAmount}
                  onChange={(e) => setForm({ ...form, actualAmount: e.target.value })}
                />
              </label>
            </div>
            <button className="btn btn-primary" disabled={create.isPending}>
              Add item
            </button>
          </form>
        </Modal>
      )}
    </>
  );
}

function sum(items: BudgetItem[], key: 'plannedAmount' | 'actualAmount'): number {
  return items.reduce((s, i) => s + (i[key] || 0), 0);
}

function groupByCategory(items: BudgetItem[]) {
  const out: Record<string, { planned: number; actual: number }> = {};
  for (const i of items) {
    if (!out[i.category]) out[i.category] = { planned: 0, actual: 0 };
    out[i.category].planned += i.plannedAmount;
    out[i.category].actual += i.actualAmount;
  }
  return out;
}
