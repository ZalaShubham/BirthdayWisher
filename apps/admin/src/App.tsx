import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import axios from 'axios';
import { Activity, LogOut, ShieldCheck, Users } from 'lucide-react';
import type { ApiResponse, AuthResponseDTO, PaginatedResponse, UserDTO } from '@birthdaywisher/shared-types';

const API_BASE = import.meta.env.VITE_API_BASE_URL ?? 'http://localhost:4000/api/v1';

interface AdminMetrics {
  users: { total: number; active: number; suspended: number };
  contacts: { total: number };
  integrations: { connectedBusinessAccounts: number };
  messages: Record<string, number>;
}

interface AdminHealth {
  api: string;
  uptimeSeconds: number;
  dependencies: { mongodb: string; redis: string };
  queue: Record<string, number | string>;
}

interface AuditLogItem {
  id: string;
  actorUserId: string;
  action: string;
  targetType: string;
  targetId?: string;
  details?: string;
  createdAt: string;
}

export default function App() {
  const queryClient = useQueryClient();
  const [token, setToken] = useState<string | null>(() => localStorage.getItem('bw_admin_token'));
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loginError, setLoginError] = useState<string | null>(null);
  const [tab, setTab] = useState<'overview' | 'users' | 'audit'>('overview');
  const [search, setSearch] = useState('');

  const authHeaders = token ? { Authorization: `Bearer ${token}` } : {};

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoginError(null);
    try {
      const res = await axios.post<ApiResponse<AuthResponseDTO>>(`${API_BASE}/auth/login`, {
        email,
        password,
      });
      const data = res.data.data!;
      if (data.user.role !== 'admin') {
        setLoginError('Access denied: Administrator role required.');
        return;
      }
      localStorage.setItem('bw_admin_token', data.tokens.accessToken);
      setToken(data.tokens.accessToken);
    } catch {
      setLoginError('Invalid credentials.');
    }
  };

  const handleLogout = () => {
    localStorage.removeItem('bw_admin_token');
    setToken(null);
  };

  const { data: metrics } = useQuery({
    queryKey: ['admin-metrics'],
    enabled: Boolean(token),
    queryFn: async () => {
      const res = await axios.get<ApiResponse<AdminMetrics>>(`${API_BASE}/admin/metrics`, {
        headers: authHeaders,
      });
      return res.data.data!;
    },
  });

  const { data: health } = useQuery({
    queryKey: ['admin-health'],
    enabled: Boolean(token),
    queryFn: async () => {
      const res = await axios.get<ApiResponse<AdminHealth>>(`${API_BASE}/admin/health`, {
        headers: authHeaders,
      });
      return res.data.data!;
    },
  });

  const { data: usersData } = useQuery({
    queryKey: ['admin-users', search],
    enabled: Boolean(token) && tab === 'users',
    queryFn: async () => {
      const res = await axios.get<ApiResponse<PaginatedResponse<UserDTO>>>(
        `${API_BASE}/admin/users`,
        {
          params: { ...(search ? { search } : {}) },
          headers: authHeaders,
        }
      );
      return res.data.data!;
    },
  });

  const { data: auditLogs = [] } = useQuery({
    queryKey: ['admin-audit'],
    enabled: Boolean(token) && tab === 'audit',
    queryFn: async () => {
      const res = await axios.get<ApiResponse<AuditLogItem[]>>(`${API_BASE}/admin/audit-logs`, {
        headers: authHeaders,
      });
      return res.data.data ?? [];
    },
  });

  const toggleStatusMutation = useMutation({
    mutationFn: ({ id, status }: { id: string; status: 'active' | 'suspended' }) =>
      axios.patch(
        `${API_BASE}/admin/users/${id}/status`,
        { status },
        { headers: authHeaders }
      ),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['admin-users'] });
      void queryClient.invalidateQueries({ queryKey: ['admin-metrics'] });
      void queryClient.invalidateQueries({ queryKey: ['admin-audit'] });
    },
  });

  if (!token) {
    return (
      <div className="min-h-screen flex items-center justify-center p-6 bg-slate-50 dark:bg-slate-950">
        <form
          onSubmit={handleLogin}
          className="max-w-md w-full rounded-2xl border border-slate-200 bg-white p-8 shadow-sm dark:border-slate-800 dark:bg-slate-900 space-y-4"
        >
          <div className="flex items-center gap-3">
            <div className="h-10 w-10 rounded-xl bg-slate-900 text-white dark:bg-indigo-600 flex items-center justify-center">
              <ShieldCheck className="h-5 w-5" />
            </div>
            <div>
              <h1 className="text-lg font-semibold">BirthdayWisher Admin</h1>
              <p className="text-xs text-slate-500">Least-privilege operations console</p>
            </div>
          </div>

          {loginError && <p className="text-sm text-red-600">{loginError}</p>}

          <div>
            <label className="block text-sm font-medium mb-1">Admin Email</label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
            />
          </div>
          <div>
            <label className="block text-sm font-medium mb-1">Password</label>
            <input
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
            />
          </div>
          <button
            type="submit"
            className="w-full rounded-lg bg-slate-900 py-2.5 text-sm font-medium text-white hover:bg-slate-800 dark:bg-indigo-600"
          >
            Sign in to Admin
          </button>
        </form>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950">
      <header className="border-b border-slate-200 bg-white px-6 h-16 flex items-center justify-between dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-center gap-6">
          <div className="flex items-center gap-2.5 font-semibold">
            <ShieldCheck className="h-5 w-5 text-indigo-600" />
            BirthdayWisher Admin
          </div>
          <nav className="flex gap-2">
            {(
              [
                ['overview', 'System & Queue'],
                ['users', 'Users'],
                ['audit', 'Audit Logs'],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setTab(key)}
                className={`px-3 py-1.5 rounded-lg text-sm font-medium ${
                  tab === key
                    ? 'bg-indigo-50 text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300'
                    : 'text-slate-600 hover:bg-slate-100 dark:text-slate-400'
                }`}
              >
                {label}
              </button>
            ))}
          </nav>
        </div>
        <button
          type="button"
          onClick={handleLogout}
          className="inline-flex items-center gap-1.5 text-sm text-slate-600 hover:text-slate-900"
        >
          <LogOut className="h-4 w-4" /> Sign out
        </button>
      </header>

      <main className="max-w-6xl mx-auto p-6 space-y-6">
        {tab === 'overview' && (
          <div className="space-y-6">
            <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
              <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
                <div className="text-xs text-slate-500 uppercase">Total Users</div>
                <div className="text-2xl font-semibold mt-1">{metrics?.users.total ?? 0}</div>
                <div className="text-xs text-slate-400 mt-1">
                  {metrics?.users.active ?? 0} active · {metrics?.users.suspended ?? 0} suspended
                </div>
              </div>
              <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
                <div className="text-xs text-slate-500 uppercase">Contacts (Aggregate)</div>
                <div className="text-2xl font-semibold mt-1">{metrics?.contacts.total ?? 0}</div>
              </div>
              <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
                <div className="text-xs text-slate-500 uppercase">Business WABAs</div>
                <div className="text-2xl font-semibold mt-1">
                  {metrics?.integrations.connectedBusinessAccounts ?? 0}
                </div>
              </div>
              <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
                <div className="text-xs text-slate-500 uppercase">Dependencies</div>
                <div className="text-sm font-medium mt-2 flex items-center gap-2">
                  <Activity className="h-4 w-4 text-emerald-500" />
                  Mongo: {health?.dependencies.mongodb ?? '...'} · Redis:{' '}
                  {health?.dependencies.redis ?? '...'}
                </div>
              </div>
            </div>
          </div>
        )}

        {tab === 'users' && (
          <div className="space-y-4">
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search users by name or email..."
              className="w-full max-w-sm rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm dark:border-slate-700 dark:bg-slate-900"
            />
            <div className="rounded-xl border border-slate-200 bg-white overflow-hidden dark:border-slate-800 dark:bg-slate-900">
              <table className="w-full text-sm text-left">
                <thead className="bg-slate-50 text-xs uppercase text-slate-500 dark:bg-slate-950/60">
                  <tr>
                    <th className="px-4 py-3">User</th>
                    <th className="px-4 py-3">Role</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {(usersData?.items ?? []).map((u) => (
                    <tr key={u.id}>
                      <td className="px-4 py-3">
                        <div className="font-medium flex items-center gap-2">
                          <Users className="h-4 w-4 text-slate-400" />
                          {u.name}
                        </div>
                        <div className="text-xs text-slate-400">{u.email}</div>
                      </td>
                      <td className="px-4 py-3">{u.role}</td>
                      <td className="px-4 py-3">{u.status}</td>
                      <td className="px-4 py-3 text-right">
                        {u.role !== 'admin' && (
                          <button
                            type="button"
                            onClick={() =>
                              toggleStatusMutation.mutate({
                                id: u.id,
                                status: u.status === 'active' ? 'suspended' : 'active',
                              })
                            }
                            className="rounded-lg border border-slate-300 px-3 py-1 text-xs font-medium dark:border-slate-700"
                          >
                            {u.status === 'active' ? 'Suspend' : 'Activate'}
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {tab === 'audit' && (
          <div className="rounded-xl border border-slate-200 bg-white divide-y divide-slate-100 dark:border-slate-800 dark:bg-slate-900 dark:divide-slate-800">
            {auditLogs.length === 0 ? (
              <div className="p-8 text-center text-sm text-slate-500">No audit logs yet.</div>
            ) : (
              auditLogs.map((l) => (
                <div key={l.id} className="p-4 flex items-center justify-between text-sm">
                  <div>
                    <span className="font-medium">{l.action}</span>{' '}
                    <span className="text-slate-500">({l.targetType})</span>
                    {l.details && <div className="text-xs text-slate-400">{l.details}</div>}
                  </div>
                  <span className="text-xs text-slate-400">
                    {new Date(l.createdAt).toLocaleString()}
                  </span>
                </div>
              ))
            )}
          </div>
        )}
      </main>
    </div>
  );
}
