import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Check, ExternalLink, RefreshCw, X } from 'lucide-react';
import type {
  ApiResponse,
  PaginatedResponse,
  ScheduledMessageDTO,
} from '@birthdaywisher/shared-types';
import { apiClient } from '../lib/api.ts';

type MessageItem = ScheduledMessageDTO & { contactName?: string; contactPhone?: string };

export function MessageApprovalPage() {
  const queryClient = useQueryClient();

  const { data, isLoading } = useQuery({
    queryKey: ['messages', 'awaiting_approval'],
    queryFn: async () => {
      const res = await apiClient.get<ApiResponse<PaginatedResponse<MessageItem>>>('/messages', {
        params: { status: 'awaiting_approval', limit: 50 },
      });
      return res.data.data!;
    },
  });

  const reconcileMutation = useMutation({
    mutationFn: () => apiClient.post('/messages/reconcile'),
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: ['messages'] }),
  });

  const approveMutation = useMutation({
    mutationFn: (id: string) => apiClient.post(`/messages/${id}/approve`),
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: ['messages'] }),
  });

  const cancelMutation = useMutation({
    mutationFn: (id: string) => apiClient.post(`/messages/${id}/cancel`),
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: ['messages'] }),
  });

  const { data: pendingData } = useQuery({
    queryKey: ['messages', 'pending'],
    queryFn: async () => {
      const res = await apiClient.get<ApiResponse<PaginatedResponse<MessageItem>>>('/messages', {
        params: { status: 'pending', limit: 50 },
      });
      return res.data.data!;
    },
  });

  const markOpenedMutation = useMutation({
    mutationFn: (id: string) => apiClient.post(`/messages/${id}/mark-opened`),
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: ['messages'] }),
  });

  const markSentMutation = useMutation({
    mutationFn: (id: string) => apiClient.post(`/messages/${id}/mark-manual-sent`),
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: ['messages'] }),
  });

  const items = data?.items ?? [];
  const pendingItems = pendingData?.items ?? [];

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Message Approval</h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Review and approve scheduled birthday wishes before sending.
          </p>
        </div>
        <button
          type="button"
          onClick={() => reconcileMutation.mutate()}
          disabled={reconcileMutation.isPending}
          className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 focus:outline-none focus:ring-2 focus:ring-indigo-500/40 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
        >
          <RefreshCw className={`h-4 w-4 ${reconcileMutation.isPending ? 'animate-spin' : ''}`} />
          Check Today&apos;s Birthdays
        </button>
      </div>

      {pendingItems.length > 0 && (
        <div className="space-y-3">
          <h2 className="text-sm font-semibold uppercase tracking-wider text-indigo-600">
            Ready for Personal WhatsApp ({pendingItems.length})
          </h2>
          {pendingItems.map((m) => (
            <div
              key={m.id}
              className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900 space-y-3"
            >
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                  <p className="font-medium">{m.contactName ?? m.contactId}</p>
                  <p className="text-xs text-slate-500">
                    {m.contactPhone} · Personal WhatsApp (tap Open WhatsApp, review, then Send)
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  {m.prefilledLink && (
                    <a
                      href={m.prefilledLink}
                      target="_blank"
                      rel="noreferrer"
                      onClick={() => markOpenedMutation.mutate(m.id)}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-emerald-700"
                    >
                      <ExternalLink className="h-3.5 w-3.5" />
                      Open WhatsApp
                    </a>
                  )}
                  <button
                    type="button"
                    onClick={() => markSentMutation.mutate(m.id)}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-medium hover:bg-slate-50 dark:border-slate-700"
                  >
                    <Check className="h-3.5 w-3.5" />
                    Confirm Sent
                  </button>
                </div>
              </div>
              <p className="rounded-lg bg-slate-50 p-3 text-sm dark:bg-slate-950/60">
                {m.renderedMessage}
              </p>
            </div>
          ))}
        </div>
      )}

      {isLoading ? (
        <div className="p-10 text-center text-sm text-slate-500">Loading approvals...</div>
      ) : items.length === 0 ? (
        <div className="rounded-xl border border-slate-200 bg-white p-12 text-center dark:border-slate-800 dark:bg-slate-900 space-y-2">
          <p className="text-sm font-medium">No messages awaiting approval</p>
          <p className="text-xs text-slate-500">
            Contacts configured in Manual Approval mode will appear here on their birthday.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {items.map((m) => (
            <div
              key={m.id}
              className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900 space-y-3"
            >
              <div className="flex items-center justify-between gap-4">
                <div>
                  <p className="font-medium">{m.contactName ?? m.contactId}</p>
                  <p className="text-xs text-slate-500">
                    {m.contactPhone} · {m.whatsappAccountType} · Scheduled for{' '}
                    {new Date(m.scheduledFor).toLocaleString()}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => approveMutation.mutate(m.id)}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-emerald-700"
                  >
                    <Check className="h-3.5 w-3.5" />
                    Approve
                  </button>
                  <button
                    type="button"
                    onClick={() => cancelMutation.mutate(m.id)}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300"
                  >
                    <X className="h-3.5 w-3.5" />
                    Cancel
                  </button>
                </div>
              </div>
              <p className="rounded-lg bg-slate-50 p-3 text-sm dark:bg-slate-950/60">
                {m.renderedMessage}
              </p>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
