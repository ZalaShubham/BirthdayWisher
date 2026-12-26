import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { History, RefreshCw, RotateCw } from 'lucide-react';
import { MESSAGE_STATUSES } from '@birthdaywisher/constants';
import type {
  ApiResponse,
  PaginatedResponse,
  ScheduledMessageDTO,
} from '@birthdaywisher/shared-types';
import { apiClient } from '../lib/api.ts';

type MessageItem = ScheduledMessageDTO & { contactName?: string; contactPhone?: string };

export function MessageHistoryPage() {
  const queryClient = useQueryClient();
  const [status, setStatus] = useState('');
  const [page, setPage] = useState(1);

  const { data, isLoading } = useQuery({
    queryKey: ['messages', 'history', status, page],
    queryFn: async () => {
      const res = await apiClient.get<ApiResponse<PaginatedResponse<MessageItem>>>('/messages', {
        params: { page, limit: 20, ...(status ? { status } : {}) },
      });
      return res.data.data!;
    },
  });

  const reconcileMutation = useMutation({
    mutationFn: () => apiClient.post('/messages/reconcile'),
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: ['messages'] }),
  });

  const retryMutation = useMutation({
    mutationFn: (id: string) => apiClient.post(`/messages/${id}/retry`),
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: ['messages'] }),
  });

  const items = data?.items ?? [];

  return (
    <div className="max-w-6xl mx-auto space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Message History</h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Track scheduled, pending, sent, delivered, failed, and skipped birthday wishes.
          </p>
        </div>
        <div className="flex items-center gap-2.5">
          <select
            value={status}
            onChange={(e) => {
              setStatus(e.target.value);
              setPage(1);
            }}
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900"
          >
            <option value="">All Statuses</option>
            {MESSAGE_STATUSES.map((s) => (
              <option key={s} value={s}>
                {s.replace('_', ' ')}
              </option>
            ))}
          </select>
          <button
            type="button"
            onClick={() => reconcileMutation.mutate()}
            disabled={reconcileMutation.isPending}
            className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 focus:outline-none focus:ring-2 focus:ring-indigo-500/40 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            <RefreshCw className={`h-4 w-4 ${reconcileMutation.isPending ? 'animate-spin' : ''}`} />
            Reconcile Today
          </button>
        </div>
      </div>

      <div className="rounded-xl border border-slate-200 bg-white overflow-hidden dark:border-slate-800 dark:bg-slate-900">
        {isLoading ? (
          <div className="p-10 text-center text-sm text-slate-500">Loading history...</div>
        ) : items.length === 0 ? (
          <div className="p-12 text-center space-y-2">
            <History className="h-10 w-10 text-slate-300 mx-auto" />
            <p className="text-sm font-medium">No message records yet</p>
            <p className="text-xs text-slate-500">
              Click &ldquo;Reconcile Today&rdquo; or wait for the scheduler to process birthdays.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-slate-50 text-xs uppercase text-slate-500 dark:bg-slate-950/60">
                <tr>
                  <th className="px-4 py-3">Contact</th>
                  <th className="px-4 py-3">Channel</th>
                  <th className="px-4 py-3">Message</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Scheduled</th>
                  <th className="px-4 py-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {items.map((m) => (
                  <tr key={m.id}>
                    <td className="px-4 py-3">
                      <div className="font-medium">{m.contactName ?? m.contactId}</div>
                      <div className="text-xs text-slate-400">{m.contactPhone}</div>
                    </td>
                    <td className="px-4 py-3 text-xs">
                      {m.whatsappAccountType} ({m.sendingMode.replace('_', ' ')})
                    </td>
                    <td className="px-4 py-3 max-w-xs truncate" title={m.renderedMessage}>
                      {m.renderedMessage}
                    </td>
                    <td className="px-4 py-3">
                      <span className="inline-flex rounded-full px-2.5 py-0.5 text-xs font-medium bg-slate-100 dark:bg-slate-800">
                        {m.status}
                      </span>
                      {m.failureReason && (
                        <div className="text-xs text-red-500 mt-0.5">{m.failureReason}</div>
                      )}
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-500">
                      {new Date(m.scheduledFor).toLocaleString()}
                    </td>
                    <td className="px-4 py-3 text-right">
                      {m.status === 'failed' && !m.providerMessageId && (
                        <button
                          type="button"
                          onClick={() => retryMutation.mutate(m.id)}
                          className="inline-flex items-center gap-1 rounded-lg border border-slate-300 px-2.5 py-1 text-xs font-medium hover:bg-slate-50 dark:border-slate-700"
                        >
                          <RotateCw className="h-3 w-3" /> Retry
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
    </div>
  );
}
