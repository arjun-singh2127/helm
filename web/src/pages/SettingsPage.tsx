import { useEffect, useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useAppState } from '../app/AppStateContext';
import { useAuth } from '../auth/AuthContext';
import { api } from '../api/client';
import { useCreateWorkspace, useUpdateWorkspace } from '../api/queries';
import { Card } from '../components/ui';
import { hasRole } from '../lib/format';
import type { Role } from '../types';

export default function SettingsPage() {
  const { user } = useAuth();
  const { workspace, workspaceId, role, setWorkspaceId } = useAppState();
  const qc = useQueryClient();
  const update = useUpdateWorkspace(workspaceId ?? '');
  const createWs = useCreateWorkspace();

  const canManage = hasRole(role as Role, 'admin');
  const isOwner = hasRole(role as Role, 'owner');

  const [name, setName] = useState('');
  const [type, setType] = useState('personal');
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    if (workspace) {
      setName(workspace.name);
      setType(workspace.type);
    }
  }, [workspace?.id]);

  const [newName, setNewName] = useState('');
  const [newType, setNewType] = useState('corporate');

  const deleteWs = useMutation({
    mutationFn: () => api(`/workspaces/${workspaceId}`, { method: 'DELETE' }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['workspaces'] }),
  });

  async function saveWorkspace(e: React.FormEvent) {
    e.preventDefault();
    await update.mutateAsync({ name, type });
    setSaved(true);
    setTimeout(() => setSaved(false), 2000);
  }

  async function createWorkspace(e: React.FormEvent) {
    e.preventDefault();
    if (!newName.trim()) return;
    const res = await createWs.mutateAsync({ name: newName, type: newType });
    setNewName('');
    setWorkspaceId(res.workspace.id);
  }

  async function onDelete() {
    if (!confirm(`Delete workspace "${workspace?.name}"? This cannot be undone.`)) return;
    await deleteWs.mutateAsync();
  }

  return (
    <div className="page">
      <div className="page-head">
        <h1 className="page-title">Settings</h1>
      </div>

      <Card title="Account">
        <div className="setting-row">
          <span className="setting-label">Name</span>
          <span>{user?.name}</span>
        </div>
        <div className="setting-row">
          <span className="setting-label">Email</span>
          <span>{user?.email}</span>
        </div>
      </Card>

      <Card title="Workspace">
        <form className="form form-narrow" onSubmit={saveWorkspace}>
          <label className="field">
            <span>Name</span>
            <input value={name} onChange={(e) => setName(e.target.value)} disabled={!canManage} />
          </label>
          <label className="field">
            <span>Type</span>
            <select value={type} onChange={(e) => setType(e.target.value)} disabled={!canManage}>
              <option value="personal">Personal</option>
              <option value="corporate">Corporate (team)</option>
            </select>
            <small className="field-hint">
              Corporate workspaces show the Team tab for managing members and roles.
            </small>
          </label>
          {canManage && (
            <button className="btn btn-primary" disabled={update.isPending}>
              {saved ? 'Saved' : 'Save changes'}
            </button>
          )}
        </form>
      </Card>

      <Card title="Create a new workspace">
        <form className="form form-narrow" onSubmit={createWorkspace}>
          <label className="field">
            <span>Name</span>
            <input value={newName} onChange={(e) => setNewName(e.target.value)} required />
          </label>
          <label className="field">
            <span>Type</span>
            <select value={newType} onChange={(e) => setNewType(e.target.value)}>
              <option value="personal">Personal</option>
              <option value="corporate">Corporate (team)</option>
            </select>
          </label>
          <button className="btn btn-secondary" disabled={createWs.isPending}>
            Create workspace
          </button>
        </form>
      </Card>

      <Card title="AI insights">
        <p className="muted-text">
          AI suggestions use an OpenAI-compatible API when the <code>OPENAI_API_KEY</code>{' '}
          environment variable is set on the server. Without a key, Helm falls back to built-in
          heuristics, so the feature always works.
        </p>
      </Card>

      {isOwner && (
        <Card title="Danger zone" className="danger-card">
          <p className="muted-text">Deleting a workspace removes all its projects and data.</p>
          <button className="btn btn-danger" onClick={onDelete} disabled={deleteWs.isPending}>
            Delete this workspace
          </button>
        </Card>
      )}
    </div>
  );
}
