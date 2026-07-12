import { useState } from 'react';
import { useAppState } from '../app/AppStateContext';
import { useAuth } from '../auth/AuthContext';
import { Badge, Card, EmptyState, Modal } from '../components/ui';
import {
  useAddMember,
  useRemoveMember,
  useUpdateMember,
  useWorkspace,
} from '../api/queries';
import { hasRole, titleCase } from '../lib/format';
import type { Member, Role } from '../types';

const ROLES: Role[] = ['viewer', 'member', 'admin', 'owner'];

export default function TeamPage() {
  const { workspaceId, role } = useAppState();
  const { user } = useAuth();
  const { data, isLoading } = useWorkspace(workspaceId ?? undefined);
  const addMember = useAddMember(workspaceId ?? '');
  const updateMember = useUpdateMember(workspaceId ?? '');
  const removeMember = useRemoveMember(workspaceId ?? '');
  const canManage = hasRole(role as Role, 'admin');

  const [showInvite, setShowInvite] = useState(false);
  const [email, setEmail] = useState('');
  const [inviteRole, setInviteRole] = useState<Role>('member');
  const [error, setError] = useState('');

  const members: Member[] = data?.workspace?.memberships ?? [];

  async function invite(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    try {
      await addMember.mutateAsync({ email, role: inviteRole });
      setEmail('');
      setInviteRole('member');
      setShowInvite(false);
    } catch (err) {
      setError((err as Error).message);
    }
  }

  return (
    <div className="page">
      <div className="page-head">
        <div>
          <h1 className="page-title">Team</h1>
          <p className="page-sub">Members and roles for {data?.workspace?.name}</p>
        </div>
        {canManage && (
          <button className="btn btn-primary" onClick={() => setShowInvite(true)}>
            Add member
          </button>
        )}
      </div>

      <Card title={`Members (${members.length})`}>
        {isLoading ? (
          <div className="loading-row">Loading...</div>
        ) : members.length === 0 ? (
          <EmptyState title="No members" />
        ) : (
          <table className="table">
            <thead>
              <tr>
                <th>Name</th>
                <th>Email</th>
                <th>Role</th>
                {canManage && <th></th>}
              </tr>
            </thead>
            <tbody>
              {members.map((m) => {
                const isSelf = m.user.id === user?.id;
                return (
                  <tr key={m.id}>
                    <td>
                      {m.user.name} {isSelf && <span className="muted-text">(you)</span>}
                    </td>
                    <td>{m.user.email}</td>
                    <td>
                      {canManage && !isSelf ? (
                        <select
                          className="select select-sm"
                          value={m.role}
                          onChange={(e) => updateMember.mutate({ id: m.id, role: e.target.value })}
                        >
                          {ROLES.map((r) => (
                            <option key={r} value={r}>
                              {titleCase(r)}
                            </option>
                          ))}
                        </select>
                      ) : (
                        <Badge tone="role">{titleCase(m.role)}</Badge>
                      )}
                    </td>
                    {canManage && (
                      <td>
                        {!isSelf && (
                          <button
                            className="btn btn-ghost btn-sm"
                            onClick={() => removeMember.mutate(m.id)}
                          >
                            Remove
                          </button>
                        )}
                      </td>
                    )}
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </Card>

      {showInvite && (
        <Modal title="Add member" onClose={() => setShowInvite(false)}>
          <form className="form" onSubmit={invite}>
            <p className="muted-text">
              The person must already have a Helm account. Enter their email to add them.
            </p>
            <label className="field">
              <span>Email</span>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
              />
            </label>
            <label className="field">
              <span>Role</span>
              <select value={inviteRole} onChange={(e) => setInviteRole(e.target.value as Role)}>
                {ROLES.map((r) => (
                  <option key={r} value={r}>
                    {titleCase(r)}
                  </option>
                ))}
              </select>
            </label>
            {error && <div className="alert alert-error">{error}</div>}
            <button className="btn btn-primary" disabled={addMember.isPending}>
              Add member
            </button>
          </form>
        </Modal>
      )}
    </div>
  );
}
