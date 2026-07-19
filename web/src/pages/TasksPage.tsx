import { useState } from 'react';
import { useAppState } from '../app/AppStateContext';
import { ProjectGate } from '../components/ProjectGate';
import { Badge, Card, Modal } from '../components/ui';
import {
  useCreateTask,
  useDeleteTask,
  useUpdateTask,
  useWorkspace,
} from '../api/queries';
import { formatDate, hasRole, titleCase, toDateInput } from '../lib/format';
import type { Role, Task, TaskStatus } from '../types';

const COLUMNS: { key: TaskStatus; label: string }[] = [
  { key: 'todo', label: 'To do' },
  { key: 'doing', label: 'In progress' },
  { key: 'done', label: 'Done' },
];

const NEXT: Record<TaskStatus, TaskStatus | null> = { todo: 'doing', doing: 'done', done: null };
const PREV: Record<TaskStatus, TaskStatus | null> = { todo: null, doing: 'todo', done: 'doing' };

export default function TasksPage() {
  return (
    <div className="page">
      <div className="page-head">
        <h1 className="page-title">Tasks</h1>
      </div>
      <ProjectGate>{({ project, role }) => <TaskBoard project={project} role={role} />}</ProjectGate>
    </div>
  );
}

function TaskBoard({ project, role }: { project: any; role: string }) {
  const { workspaceId } = useAppState();
  const { data: wsData } = useWorkspace(workspaceId ?? undefined);
  const members = wsData?.workspace?.memberships ?? [];
  const create = useCreateTask(project.id);
  const update = useUpdateTask(project.id);
  const remove = useDeleteTask(project.id);
  const canEdit = hasRole(role as Role, 'member');

  const [view, setView] = useState<'board' | 'list'>('board');
  const [showNew, setShowNew] = useState(false);
  const [title, setTitle] = useState('');
  const [priority, setPriority] = useState('medium');
  const [assigneeFilter, setAssigneeFilter] = useState<string>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | TaskStatus>('all');

  const tasks: Task[] = project.tasks ?? [];
  const visibleTasks = tasks.filter((t) => {
    if (assigneeFilter === 'unassigned' && t.assigneeId) return false;
    if (
      assigneeFilter !== 'all' &&
      assigneeFilter !== 'unassigned' &&
      t.assigneeId !== assigneeFilter
    )
      return false;
    if (statusFilter !== 'all' && t.status !== statusFilter) return false;
    return true;
  });

  async function addTask(e: React.FormEvent) {
    e.preventDefault();
    if (!title.trim()) return;
    await create.mutateAsync({ title, priority });
    setTitle('');
    setPriority('medium');
    setShowNew(false);
  }

  return (
    <>
      <Card
        title={`${project.name} - ${
          visibleTasks.length === tasks.length
            ? `${tasks.length} tasks`
            : `${visibleTasks.length} of ${tasks.length} tasks`
        }`}
        actions={
          <div className="btn-row">
            <select
              className="select select-sm"
              value={assigneeFilter}
              onChange={(e) => setAssigneeFilter(e.target.value)}
              aria-label="Filter by assignee"
            >
              <option value="all">All assignees</option>
              <option value="unassigned">Unassigned</option>
              {members.map((m) => (
                <option key={m.user.id} value={m.user.id}>
                  {m.user.name}
                </option>
              ))}
            </select>
            <select
              className="select select-sm"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as 'all' | TaskStatus)}
              aria-label="Filter by status"
            >
              <option value="all">All statuses</option>
              {COLUMNS.map((c) => (
                <option key={c.key} value={c.key}>
                  {c.label}
                </option>
              ))}
            </select>
            <div className="segmented">
              <button
                className={view === 'board' ? 'active' : ''}
                onClick={() => setView('board')}
              >
                Board
              </button>
              <button
                className={view === 'list' ? 'active' : ''}
                onClick={() => setView('list')}
              >
                List
              </button>
            </div>
            {canEdit && (
              <button className="btn btn-primary" onClick={() => setShowNew(true)}>
                New task
              </button>
            )}
          </div>
        }
      >
        {view === 'board' ? (
          <div className="kanban">
            {COLUMNS.map((col) => {
              const colTasks = visibleTasks.filter((t) => t.status === col.key);
              return (
                <div className="kanban-col" key={col.key}>
                  <div className="kanban-col-head">
                    <span>{col.label}</span>
                    <span className="count-pill">{colTasks.length}</span>
                  </div>
                  <div className="kanban-col-body">
                    {colTasks.map((t) => (
                      <TaskCard
                        key={t.id}
                        task={t}
                        canEdit={canEdit}
                        members={members}
                        onMove={(dir) => {
                          const target = dir === 'next' ? NEXT[t.status] : PREV[t.status];
                          if (target) update.mutate({ id: t.id, status: target });
                        }}
                        onPriority={(p) => update.mutate({ id: t.id, priority: p })}
                        onAssignee={(id) => update.mutate({ id: t.id, assigneeId: id })}
                        onDue={(d) => update.mutate({ id: t.id, dueDate: d })}
                        onDelete={() => remove.mutate(t.id)}
                      />
                    ))}
                    {colTasks.length === 0 && <div className="kanban-empty">Nothing here</div>}
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          <table className="table">
            <thead>
              <tr>
                <th>Task</th>
                <th>Status</th>
                <th>Priority</th>
                <th>Assignee</th>
                <th>Due</th>
                {canEdit && <th></th>}
              </tr>
            </thead>
            <tbody>
              {visibleTasks.map((t) => (
                <tr key={t.id}>
                  <td>{t.title}</td>
                  <td>
                    <Badge tone={statusTone(t.status)}>{titleCase(t.status)}</Badge>
                  </td>
                  <td>
                    <Badge tone={priorityTone(t.priority)}>{titleCase(t.priority)}</Badge>
                  </td>
                  <td>{t.assignee?.name ?? '-'}</td>
                  <td>{formatDate(t.dueDate)}</td>
                  {canEdit && (
                    <td>
                      <button className="btn btn-ghost btn-sm" onClick={() => remove.mutate(t.id)}>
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
        <Modal
          title="New task"
          onClose={() => {
            setShowNew(false);
            setTitle('');
            setPriority('medium');
          }}
        >
          <form className="form" onSubmit={addTask}>
            <label className="field">
              <span>Title</span>
              <input value={title} onChange={(e) => setTitle(e.target.value)} required />
            </label>
            <label className="field">
              <span>Priority</span>
              <select value={priority} onChange={(e) => setPriority(e.target.value)}>
                <option value="low">Low</option>
                <option value="medium">Medium</option>
                <option value="high">High</option>
              </select>
            </label>
            <button className="btn btn-primary" disabled={create.isPending}>
              Add task
            </button>
          </form>
        </Modal>
      )}
    </>
  );
}

function TaskCard({
  task,
  canEdit,
  members,
  onMove,
  onPriority,
  onAssignee,
  onDue,
  onDelete,
}: {
  task: Task;
  canEdit: boolean;
  members: any[];
  onMove: (dir: 'prev' | 'next') => void;
  onPriority: (p: string) => void;
  onAssignee: (id: string | null) => void;
  onDue: (d: string | null) => void;
  onDelete: () => void;
}) {
  const overdue =
    task.dueDate && !task.completed && new Date(task.dueDate) < new Date();
  return (
    <div className="task-card">
      <div className="task-card-top">
        <span className="task-title">{task.title}</span>
        <Badge tone={priorityTone(task.priority)}>{task.priority}</Badge>
      </div>
      <div className="task-card-meta">
        {task.dueDate && (
          <span className={overdue ? 'due overdue' : 'due'}>{formatDate(task.dueDate)}</span>
        )}
        {task.assignee && <span className="assignee">{task.assignee.name}</span>}
      </div>
      {canEdit && (
        <div className="task-card-controls">
          <button
            className="btn btn-ghost btn-sm"
            disabled={!PREV[task.status]}
            onClick={() => onMove('prev')}
          >
            &lt;
          </button>
          <select
            className="select select-sm"
            value={task.priority}
            onChange={(e) => onPriority(e.target.value)}
          >
            <option value="low">Low</option>
            <option value="medium">Med</option>
            <option value="high">High</option>
          </select>
          <select
            className="select select-sm"
            value={task.assigneeId ?? ''}
            onChange={(e) => onAssignee(e.target.value || null)}
          >
            <option value="">Unassigned</option>
            {members.map((m) => (
              <option key={m.user.id} value={m.user.id}>
                {m.user.name}
              </option>
            ))}
          </select>
          <input
            type="date"
            className="select select-sm"
            value={toDateInput(task.dueDate)}
            onChange={(e) => onDue(e.target.value || null)}
          />
          <button
            className="btn btn-ghost btn-sm"
            disabled={!NEXT[task.status]}
            onClick={() => onMove('next')}
          >
            &gt;
          </button>
          <button className="btn btn-ghost btn-sm danger" onClick={onDelete}>
            x
          </button>
        </div>
      )}
    </div>
  );
}

function statusTone(status: string): string {
  return status === 'done' ? 'success' : status === 'doing' ? 'brand' : 'default';
}
function priorityTone(p: string): string {
  return p === 'high' ? 'danger' : p === 'medium' ? 'warning' : 'muted';
}
