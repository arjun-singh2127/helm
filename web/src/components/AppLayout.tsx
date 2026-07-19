import { useState } from 'react';
import { NavLink, Outlet } from 'react-router-dom';
import { useAuth } from '../auth/AuthContext';
import { useAppState } from '../app/AppStateContext';
import { useProjects } from '../api/queries';
import { applyTheme, getInitialTheme, type Theme } from '../lib/theme';

const NAV = [
  { to: '/', label: 'Dashboard', end: true },
  { to: '/timeline', label: 'Timeline' },
  { to: '/tasks', label: 'Tasks' },
  { to: '/budget', label: 'Budget' },
  { to: '/capital', label: 'Capital' },
  { to: '/insights', label: 'AI Insights' },
  { to: '/reports', label: 'Reports' },
];

export function AppLayout() {
  const { user, logout } = useAuth();
  const { workspaces, workspace, workspaceId, setWorkspaceId, projectId, setProjectId } =
    useAppState();
  const { data: projectsData } = useProjects(workspaceId ?? undefined);
  const projects = projectsData?.projects ?? [];

  const [theme, setTheme] = useState<Theme>(() => getInitialTheme());
  function toggleTheme() {
    const next: Theme = theme === 'dark' ? 'light' : 'dark';
    setTheme(next);
    applyTheme(next);
  }

  const isCorporate = workspace?.type === 'corporate';

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <div className="brand">
          <span className="brand-mark">H</span>
          <span className="brand-name">Helm</span>
        </div>
        <nav className="nav">
          {NAV.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}
            >
              {item.label}
            </NavLink>
          ))}
          {isCorporate && (
            <NavLink
              to="/team"
              className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}
            >
              Team
            </NavLink>
          )}
          <NavLink
            to="/settings"
            className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}
          >
            Settings
          </NavLink>
        </nav>
        <div className="sidebar-footer">
          <div className="user-chip">
            <div className="avatar">{(user?.name || '?').charAt(0).toUpperCase()}</div>
            <div className="user-meta">
              <div className="user-name">{user?.name}</div>
              <div className="user-email">{user?.email}</div>
            </div>
          </div>
          <button className="btn btn-ghost btn-block" onClick={logout}>
            Sign out
          </button>
        </div>
      </aside>

      <div className="main">
        <header className="topbar">
          <div className="topbar-group">
            <label className="field-inline">
              <span className="field-inline-label">Workspace</span>
              <select
                className="select"
                value={workspaceId ?? ''}
                onChange={(e) => setWorkspaceId(e.target.value)}
              >
                {workspaces.map((w) => (
                  <option key={w.id} value={w.id}>
                    {w.name} {w.type === 'personal' ? '(personal)' : ''}
                  </option>
                ))}
              </select>
            </label>

            <label className="field-inline">
              <span className="field-inline-label">Project</span>
              <select
                className="select"
                value={projectId ?? ''}
                onChange={(e) => setProjectId(e.target.value || null)}
              >
                <option value="">All / none</option>
                {projects.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
            </label>
          </div>
          <div className="topbar-badge">
            <button
              className="icon-btn"
              onClick={toggleTheme}
              aria-label="Toggle light and dark theme"
              title={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
            >
              {theme === 'dark' ? '☀' : '☾'}
            </button>
            {workspace?.role && <span className="badge badge-role">{workspace.role}</span>}
          </div>
        </header>

        <main className="content">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
