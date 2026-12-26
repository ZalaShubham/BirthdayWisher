import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { Download, Plus, RotateCcw, Search, Trash2, Upload, Users } from 'lucide-react';
import { CONSENT_STATUSES, SENDING_MODES } from '@birthdaywisher/constants';
import type { ApiResponse, ContactDTO, PaginatedResponse } from '@birthdaywisher/shared-types';
import { apiClient } from '../lib/api.ts';

const MONTHS = [
  'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
  'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec',
];

export function ContactsPage() {
  const queryClient = useQueryClient();
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [consentStatus, setConsentStatus] = useState('');
  const [sendingMode, setSendingMode] = useState('');
  const [includeDeleted, setIncludeDeleted] = useState(false);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);

  const { data, isLoading, isError } = useQuery({
    queryKey: ['contacts', { page, search, consentStatus, sendingMode, includeDeleted }],
    queryFn: async () => {
      const res = await apiClient.get<ApiResponse<PaginatedResponse<ContactDTO>>>('/contacts', {
        params: {
          page,
          limit: 15,
          ...(search ? { search } : {}),
          ...(consentStatus ? { consentStatus } : {}),
          ...(sendingMode ? { sendingMode } : {}),
          ...(includeDeleted ? { includeDeleted: 'true' } : {}),
        },
      });
      return res.data.data!;
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => apiClient.delete(`/contacts/${id}`),
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: ['contacts'] }),
  });

  const restoreMutation = useMutation({
    mutationFn: (id: string) => apiClient.post(`/contacts/${id}/restore`),
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: ['contacts'] }),
  });

  const bulkMutation = useMutation({
    mutationFn: (payload: { contactIds: string[]; enabled?: boolean }) =>
      apiClient.post('/contacts/bulk-update', payload),
    onSuccess: () => {
      setSelectedIds([]);
      void queryClient.invalidateQueries({ queryKey: ['contacts'] });
    },
  });

  const handleExport = async () => {
    const res = await apiClient.get('/contacts/export', { responseType: 'blob' });
    const url = URL.createObjectURL(res.data);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'birthdaywisher-contacts.csv';
    a.click();
    URL.revokeObjectURL(url);
  };

  const toggleSelect = (id: string) => {
    setSelectedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const items = data?.items ?? [];
  const pagination = data?.pagination;

  return (
    <div className="max-w-6xl mx-auto space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Contacts</h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Manage birthdays, WhatsApp consent, and sending preferences.
          </p>
        </div>
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={handleExport}
            className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm font-medium hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:hover:bg-slate-800"
          >
            <Download className="h-4 w-4" />
            Export CSV
          </button>
          <Link
            to="/contacts/import"
            className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm font-medium hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:hover:bg-slate-800"
          >
            <Upload className="h-4 w-4" />
            Import CSV
          </Link>
          <Link
            to="/contacts/new"
            className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700"
          >
            <Plus className="h-4 w-4" />
            Add Contact
          </Link>
        </div>
      </div>

      <div className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900 flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-[220px]">
          <Search className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            placeholder="Search name, phone, email, relationship..."
            className="w-full rounded-lg border border-slate-300 bg-white pl-9 pr-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
          />
        </div>
        <select
          value={consentStatus}
          onChange={(e) => {
            setConsentStatus(e.target.value);
            setPage(1);
          }}
          className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
        >
          <option value="">All Consent</option>
          {CONSENT_STATUSES.map((s) => (
            <option key={s} value={s}>
              {s.replace('_', ' ')}
            </option>
          ))}
        </select>
        <select
          value={sendingMode}
          onChange={(e) => {
            setSendingMode(e.target.value);
            setPage(1);
          }}
          className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
        >
          <option value="">All Modes</option>
          {SENDING_MODES.map((m) => (
            <option key={m} value={m}>
              {m.replace('_', ' ')}
            </option>
          ))}
        </select>
        <label className="inline-flex items-center gap-2 text-sm text-slate-600 dark:text-slate-300 cursor-pointer">
          <input
            type="checkbox"
            checked={includeDeleted}
            onChange={(e) => {
              setIncludeDeleted(e.target.checked);
              setPage(1);
            }}
            className="h-4 w-4 rounded border-slate-300 text-indigo-600"
          />
          Show deleted
        </label>
      </div>

      {selectedIds.length > 0 && (
        <div className="rounded-xl border border-indigo-200 bg-indigo-50 px-4 py-3 flex items-center justify-between dark:border-indigo-900/50 dark:bg-indigo-950/40">
          <span className="text-sm font-medium">{selectedIds.length} selected</span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => bulkMutation.mutate({ contactIds: selectedIds, enabled: true })}
              className="rounded-lg bg-white px-3 py-1.5 text-xs font-medium border border-slate-200 hover:bg-slate-50 dark:bg-slate-900 dark:border-slate-700"
            >
              Enable
            </button>
            <button
              type="button"
              onClick={() => bulkMutation.mutate({ contactIds: selectedIds, enabled: false })}
              className="rounded-lg bg-white px-3 py-1.5 text-xs font-medium border border-slate-200 hover:bg-slate-50 dark:bg-slate-900 dark:border-slate-700"
            >
              Disable
            </button>
          </div>
        </div>
      )}

      <div className="rounded-xl border border-slate-200 bg-white overflow-hidden dark:border-slate-800 dark:bg-slate-900">
        {isLoading ? (
          <div className="p-10 text-center text-sm text-slate-500">Loading contacts...</div>
        ) : isError ? (
          <div className="p-10 text-center text-sm text-red-600">
            Failed to load contacts. Please try again.
          </div>
        ) : items.length === 0 ? (
          <div className="p-12 text-center space-y-3">
            <Users className="h-10 w-10 text-slate-300 mx-auto" />
            <p className="text-sm font-medium">No contacts found</p>
            <p className="text-xs text-slate-500">
              Add a contact manually or import a CSV file to get started.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-slate-50 text-xs uppercase text-slate-500 dark:bg-slate-950/60">
                <tr>
                  <th className="px-4 py-3 w-10"></th>
                  <th className="px-4 py-3">Name</th>
                  <th className="px-4 py-3">Phone</th>
                  <th className="px-4 py-3">Birthday</th>
                  <th className="px-4 py-3">Consent</th>
                  <th className="px-4 py-3">Mode</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {items.map((c) => (
                  <tr key={c.id} className={c.deletedAt ? 'opacity-60' : ''}>
                    <td className="px-4 py-3">
                      <input
                        type="checkbox"
                        checked={selectedIds.includes(c.id)}
                        onChange={() => toggleSelect(c.id)}
                        disabled={Boolean(c.deletedAt)}
                        className="h-4 w-4 rounded border-slate-300 text-indigo-600"
                      />
                    </td>
                    <td className="px-4 py-3">
                      <Link
                        to={`/contacts/${c.id}`}
                        className="font-medium text-indigo-600 hover:underline dark:text-indigo-400"
                      >
                        {c.fullName}
                      </Link>
                      {c.relationship && (
                        <span className="ml-2 text-xs text-slate-400">{c.relationship}</span>
                      )}
                    </td>
                    <td className="px-4 py-3 font-mono text-xs">{c.phoneNumber}</td>
                    <td className="px-4 py-3">
                      {MONTHS[c.birthdayMonth - 1]} {c.birthdayDay}
                      {c.birthYear ? `, ${c.birthYear}` : ''}
                    </td>
                    <td className="px-4 py-3">
                      <span className="inline-flex rounded-full px-2 py-0.5 text-xs font-medium bg-slate-100 dark:bg-slate-800">
                        {c.consentStatus}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-500">
                      {c.sendingMode.replace('_', ' ')}
                    </td>
                    <td className="px-4 py-3 text-right space-x-1">
                      {c.deletedAt ? (
                        <button
                          type="button"
                          onClick={() => restoreMutation.mutate(c.id)}
                          className="p-1.5 rounded-lg text-emerald-600 hover:bg-emerald-50 dark:hover:bg-emerald-950/30"
                          title="Restore contact"
                        >
                          <RotateCcw className="h-4 w-4" />
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => deleteMutation.mutate(c.id)}
                          className="p-1.5 rounded-lg text-slate-500 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-950/30"
                          title="Delete contact"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {pagination && pagination.totalPages > 1 && (
        <div className="flex items-center justify-between text-sm text-slate-500">
          <span>
            Page {pagination.page} of {pagination.totalPages} ({pagination.total} total)
          </span>
          <div className="flex gap-2">
            <button
              type="button"
              disabled={page <= 1}
              onClick={() => setPage((p) => p - 1)}
              className="rounded-lg border border-slate-300 px-3 py-1.5 disabled:opacity-50 dark:border-slate-700"
            >
              Previous
            </button>
            <button
              type="button"
              disabled={page >= pagination.totalPages}
              onClick={() => setPage((p) => p + 1)}
              className="rounded-lg border border-slate-300 px-3 py-1.5 disabled:opacity-50 dark:border-slate-700"
            >
              Next
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
