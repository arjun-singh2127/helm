import { createContext, useContext, useMemo, useState, type ReactNode } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { api, clearToken, getToken, setToken } from '../api/client';
import type { Role, User, WorkspaceType } from '../types';

interface Membership {
  id: string;
  role: Role;
  workspaceId: string;
  workspace: { id: string; name: string; type: WorkspaceType };
}

interface AuthValue {
  user: User | null;
  memberships: Membership[];
  isLoading: boolean;
  isAuthenticated: boolean;
  login: (email: string, password: string) => Promise<void>;
  register: (name: string, email: string, password: string) => Promise<void>;
  logout: () => void;
}

const AuthContext = createContext<AuthValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const qc = useQueryClient();
  const [token, setTokenState] = useState<string | null>(getToken());

  const meQuery = useQuery({
    queryKey: ['me'],
    enabled: !!token,
    retry: false,
    queryFn: () => api<{ user: User; memberships: Membership[] }>('/auth/me'),
  });

  const value = useMemo<AuthValue>(() => {
    async function login(email: string, password: string) {
      const res = await api<{ token: string; user: User }>('/auth/login', {
        method: 'POST',
        body: { email, password },
      });
      setToken(res.token);
      setTokenState(res.token);
      await qc.invalidateQueries({ queryKey: ['me'] });
    }

    async function register(name: string, email: string, password: string) {
      const res = await api<{ token: string; user: User }>('/auth/register', {
        method: 'POST',
        body: { name, email, password },
      });
      setToken(res.token);
      setTokenState(res.token);
      await qc.invalidateQueries({ queryKey: ['me'] });
    }

    function logout() {
      clearToken();
      setTokenState(null);
      qc.clear();
    }

    return {
      user: meQuery.data?.user ?? null,
      memberships: meQuery.data?.memberships ?? [],
      isLoading: !!token && meQuery.isLoading,
      isAuthenticated: !!token && !!meQuery.data?.user,
      login,
      register,
      logout,
    };
  }, [meQuery.data, meQuery.isLoading, token, qc]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
