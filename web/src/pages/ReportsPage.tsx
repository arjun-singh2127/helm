import { ProjectGate } from '../components/ProjectGate';
import { Card, ProgressBar } from '../components/ui';
import { money } from '../lib/format';
import type { BudgetItem, Milestone, Task } from '../types';

export default function ReportsPage() {
  return (
    <div className="page">
      <div className="page-head">
        <h1 className="page-title">Reports</h1>
      </div>
      <ProjectGate>{({ project }) => <Report project={project} />}</ProjectGate>
    </div>
  );
}

function Report({ project }: { project: any }) {
  const tasks: Task[] = project.tasks ?? [];
  const milestones: Milestone[] = project.milestones ?? [];
  const budget: BudgetItem[] = project.budgetItems ?? [];

  const done = tasks.filter((t) => t.completed).length;
  const taskPct = tasks.length ? Math.round((done / tasks.length) * 100) : 0;
  const overdue = tasks.filter(
    (t) => t.dueDate && !t.completed && new Date(t.dueDate) < new Date()
  ).length;
  const onTimePct = tasks.length ? Math.round(((tasks.length - overdue) / tasks.length) * 100) : 100;

  const mDone = milestones.filter((m) => m.status === 'done').length;
  const mPct = milestones.length ? Math.round((mDone / milestones.length) * 100) : 0;

  const plannedExpense = budget.filter((b) => b.type === 'expense').reduce((s, b) => s + b.plannedAmount, 0);
  const actualExpense = budget.filter((b) => b.type === 'expense').reduce((s, b) => s + b.actualAmount, 0);
  const burnPct = plannedExpense ? Math.round((actualExpense / plannedExpense) * 100) : 0;

  const counts = {
    todo: tasks.filter((t) => t.status === 'todo').length,
    doing: tasks.filter((t) => t.status === 'doing').length,
    done,
  };
  const maxCount = Math.max(counts.todo, counts.doing, counts.done, 1);

  return (
    <>
      <div className="stat-grid">
        <Metric label="Task completion" value={`${taskPct}%`} />
        <Metric label="On-track tasks" value={`${onTimePct}%`} />
        <Metric label="Milestones done" value={`${mPct}%`} />
        <Metric label="Budget burn" value={`${burnPct}%`} />
      </div>

      <Card title="Progress">
        <ReportBar label="Tasks completed" value={taskPct} />
        <ReportBar label="Milestones completed" value={mPct} />
        <ReportBar label="Budget consumed" value={burnPct} tone={burnPct > 100 ? 'danger' : 'brand'} />
      </Card>

      <Card title="Task status breakdown">
        <div className="cat-bars">
          {(['todo', 'doing', 'done'] as const).map((key) => (
            <div className="cat-row" key={key}>
              <span className="cat-name">{key}</span>
              <div className="cat-bar-track">
                <div className="cat-bar actual" style={{ width: `${(counts[key] / maxCount) * 100}%` }} />
              </div>
              <span className="cat-val">{counts[key]}</span>
            </div>
          ))}
        </div>
      </Card>

      <Card title="Financial summary">
        <table className="table">
          <tbody>
            <tr>
              <td>Planned expense</td>
              <td>{money(plannedExpense)}</td>
            </tr>
            <tr>
              <td>Actual expense</td>
              <td>{money(actualExpense)}</td>
            </tr>
            <tr>
              <td>Variance</td>
              <td className={actualExpense > plannedExpense ? 'negative' : 'positive'}>
                {money(plannedExpense - actualExpense)}
              </td>
            </tr>
            <tr>
              <td>Overdue tasks</td>
              <td>{overdue}</td>
            </tr>
          </tbody>
        </table>
      </Card>
    </>
  );
}

function Metric({ label, value }: { label: string; value: string }) {
  return (
    <div className="stat-card">
      <div className="stat-value">{value}</div>
      <div className="stat-label">{label}</div>
    </div>
  );
}

function ReportBar({ label, value, tone = 'brand' }: { label: string; value: number; tone?: string }) {
  return (
    <div className="report-bar">
      <div className="report-bar-head">
        <span>{label}</span>
        <span>{value}%</span>
      </div>
      <ProgressBar value={value} tone={tone} />
    </div>
  );
}
