import { useState } from 'react';
import { ProjectGate } from '../components/ProjectGate';
import { Badge, Card, EmptyState, Modal } from '../components/ui';
import {
  useCreateMilestone,
  useDeleteMilestone,
  useUpdateMilestone,
} from '../api/queries';
import { formatDate, hasRole, titleCase, toDateInput } from '../lib/format';
import type { Milestone, Role } from '../types';

export default function TimelinePage() {
  return (
    <div className="page">
      <div className="page-head">
        <h1 className="page-title">Timeline</h1>
      </div>
      <ProjectGate>{({ project, role }) => <Timeline project={project} role={role} />}</ProjectGate>
    </div>
  );
}

function Timeline({ project, role }: { project: any; role: string }) {
  const create = useCreateMilestone(project.id);
  const update = useUpdateMilestone(project.id);
  const remove = useDeleteMilestone(project.id);
  const canEdit = hasRole(role as Role, 'member');

  const [showNew, setShowNew] = useState(false);
  const [title, setTitle] = useState('');
  const [date, setDate] = useState('');

  const milestones: Milestone[] = [...(project.milestones ?? [])].sort(
    (a, b) => +new Date(a.date) - +new Date(b.date)
  );

  // Determine the time range for the Gantt axis.
  const dates = milestones.map((m) => +new Date(m.date));
  if (project.startDate) dates.push(+new Date(project.startDate));
  if (project.endDate) dates.push(+new Date(project.endDate));
  const min = dates.length ? Math.min(...dates) : Date.now();
  const max = dates.length ? Math.max(...dates) : Date.now() + 86400000 * 30;
  const span = Math.max(1, max - min);

  function pct(d: string) {
    return ((+new Date(d) - min) / span) * 100;
  }

  async function addMilestone(e: React.FormEvent) {
    e.preventDefault();
    if (!title.trim() || !date) return;
    await create.mutateAsync({ title, date });
    setTitle('');
    setDate('');
    setShowNew(false);
  }

  return (
    <>
      <Card
        title="Project timeline"
        actions={
          canEdit && (
            <button className="btn btn-primary" onClick={() => setShowNew(true)}>
              New milestone
            </button>
          )
        }
      >
        {milestones.length === 0 ? (
          <EmptyState title="No milestones yet" hint="Add milestones to map out the timeline." />
        ) : (
          <div className="gantt">
            <div className="gantt-axis">
              <span>{formatDate(new Date(min).toISOString())}</span>
              <span>{formatDate(new Date(max).toISOString())}</span>
            </div>
            <div className="gantt-track">
              {project.startDate && project.endDate && (
                <div
                  className="gantt-bar"
                  style={{
                    left: `${pct(project.startDate)}%`,
                    width: `${Math.max(2, pct(project.endDate) - pct(project.startDate))}%`,
                  }}
                  title={`${formatDate(project.startDate)} - ${formatDate(project.endDate)}`}
                />
              )}
              {milestones.map((m) => (
                <div
                  key={m.id}
                  className={`gantt-marker ${m.status}`}
                  style={{ left: `${pct(m.date)}%` }}
                  title={`${m.title} - ${formatDate(m.date)}`}
                >
                  <span className="gantt-dot" />
                  <span className="gantt-label">{m.title}</span>
                </div>
              ))}
            </div>
          </div>
        )}
      </Card>

      <Card title="Milestones">
        <table className="table">
          <thead>
            <tr>
              <th>Milestone</th>
              <th>Date</th>
              <th>Status</th>
              {canEdit && <th></th>}
            </tr>
          </thead>
          <tbody>
            {milestones.map((m) => (
              <tr key={m.id}>
                <td>{m.title}</td>
                <td>{formatDate(m.date)}</td>
                <td>
                  {canEdit ? (
                    <select
                      className="select select-sm"
                      value={m.status}
                      onChange={(e) => update.mutate({ id: m.id, status: e.target.value })}
                    >
                      <option value="upcoming">Upcoming</option>
                      <option value="at_risk">At risk</option>
                      <option value="done">Done</option>
                    </select>
                  ) : (
                    <Badge tone={milestoneTone(m.status)}>{titleCase(m.status)}</Badge>
                  )}
                </td>
                {canEdit && (
                  <td>
                    <button className="btn btn-ghost btn-sm" onClick={() => remove.mutate(m.id)}>
                      Delete
                    </button>
                  </td>
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </Card>

      {showNew && (
        <Modal title="New milestone" onClose={() => setShowNew(false)}>
          <form className="form" onSubmit={addMilestone}>
            <label className="field">
              <span>Title</span>
              <input value={title} onChange={(e) => setTitle(e.target.value)} required />
            </label>
            <label className="field">
              <span>Date</span>
              <input type="date" value={date} onChange={(e) => setDate(e.target.value)} required />
            </label>
            <button className="btn btn-primary" disabled={create.isPending}>
              Add milestone
            </button>
          </form>
        </Modal>
      )}
    </>
  );
}

function milestoneTone(status: string): string {
  return status === 'done' ? 'success' : status === 'at_risk' ? 'danger' : 'default';
}
