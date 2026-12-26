import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { AlertCircle, CheckCircle2, Link2, MessageSquare, Unlink } from 'lucide-react';
import type { ApiResponse, WhatsAppAccountDTO } from '@birthdaywisher/shared-types';
import { apiClient } from '../lib/api.ts';

export function WhatsAppIntegrationPage() {
  const queryClient = useQueryClient();
  const [accountType, setAccountType] = useState<'personal' | 'business'>('personal');
  const [displayName, setDisplayName] = useState('');
  const [phoneNumber, setPhoneNumber] = useState('');
  const [phoneNumberId, setPhoneNumberId] = useState('');
  const [wabaId, setWabaId] = useState('');
  const [accessToken, setAccessToken] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [metaTemplates, setMetaTemplates] = useState<
    Array<{ name: string; language: string; status: string }>
  >([]);

  const { data: statusData } = useQuery({
    queryKey: ['whatsapp-status'],
    queryFn: async () => {
      const res = await apiClient.get<
        ApiResponse<{ metaEnvConfigured: boolean; webhookVerifyConfigured: boolean }>
      >('/whatsapp/status');
      return res.data.data;
    },
  });

  const { data: accounts = [], isLoading } = useQuery({
    queryKey: ['whatsapp-accounts'],
    queryFn: async () => {
      const res = await apiClient.get<ApiResponse<WhatsAppAccountDTO[]>>('/whatsapp/accounts');
      return res.data.data ?? [];
    },
  });

  const connectMutation = useMutation({
    mutationFn: async () => {
      const payload =
        accountType === 'personal'
          ? { accountType, displayName, phoneNumber: phoneNumber || undefined }
          : {
              accountType,
              displayName,
              phoneNumber: phoneNumber || undefined,
              phoneNumberId: phoneNumberId || undefined,
              wabaId: wabaId || undefined,
              accessToken: accessToken || undefined,
            };
      return apiClient.post('/whatsapp/connect', payload);
    },
    onSuccess: () => {
      setDisplayName('');
      setPhoneNumber('');
      setPhoneNumberId('');
      setWabaId('');
      setAccessToken('');
      setError(null);
      void queryClient.invalidateQueries({ queryKey: ['whatsapp-accounts'] });
    },
    onError: (err: unknown) => {
      const msg =
        (err as { response?: { data?: { error?: { message?: string } } } })?.response?.data?.error
          ?.message ?? 'Failed to connect WhatsApp account.';
      setError(msg);
    },
  });

  const disconnectMutation = useMutation({
    mutationFn: (id: string) => apiClient.post(`/whatsapp/accounts/${id}/disconnect`),
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: ['whatsapp-accounts'] }),
  });

  const handleFetchTemplates = async (accountId: string) => {
    setError(null);
    try {
      const res = await apiClient.get<
        ApiResponse<Array<{ name: string; language: string; status: string }>>
      >(`/whatsapp/accounts/${accountId}/meta-templates`);
      setMetaTemplates(res.data.data ?? []);
    } catch (err: unknown) {
      const msg =
        (err as { response?: { data?: { error?: { message?: string } } } })?.response?.data?.error
          ?.message ?? 'Failed to fetch Meta templates.';
      setError(msg);
    }
  };

  return (
    <div className="max-w-5xl mx-auto space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">WhatsApp Integration</h1>
        <p className="text-sm text-slate-500 dark:text-slate-400">
          Connect Personal WhatsApp (prefilled chat reminders) or official Meta WhatsApp Business
          Cloud API.
        </p>
      </div>

      {statusData && !statusData.metaEnvConfigured && (
        <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-800 dark:border-amber-900/50 dark:bg-amber-950/30 dark:text-amber-200 flex items-start gap-3">
          <AlertCircle className="h-5 w-5 shrink-0 mt-0.5" />
          <div>
            <p className="font-medium">Meta Cloud API environment credentials not configured</p>
            <p className="text-xs mt-0.5">
              Personal WhatsApp works immediately without Meta credentials. To enable WhatsApp
              Business Cloud API, set <code>META_APP_ID</code>, <code>META_APP_SECRET</code>,{' '}
              <code>META_ACCESS_TOKEN</code>, <code>META_PHONE_NUMBER_ID</code>, and{' '}
              <code>META_WABA_ID</code> in <code>.env</code> or enter account credentials below.
            </p>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900 space-y-4">
          <h2 className="text-base font-semibold">Connect WhatsApp Account</h2>

          <div className="grid grid-cols-2 gap-2">
            {(['personal', 'business'] as const).map((type) => (
              <button
                key={type}
                type="button"
                onClick={() => setAccountType(type)}
                className={`rounded-lg border px-3 py-2 text-sm font-medium capitalize ${
                  accountType === type
                    ? 'border-indigo-600 bg-indigo-50 text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300'
                    : 'border-slate-200 dark:border-slate-700'
                }`}
              >
                {type} WhatsApp
              </button>
            ))}
          </div>

          {accountType === 'personal' ? (
            <p className="text-xs text-slate-500">
              Personal WhatsApp generates official <code>wa.me</code> prefilled chat links and
              reminders. You review and tap Send in WhatsApp—no unofficial automation is used.
            </p>
          ) : (
            <p className="text-xs text-slate-500">
              Uses the official Meta WhatsApp Business Cloud API. Only contacts with opt-in consent
              and approved Meta templates can be sent automatically.
            </p>
          )}

          {error && <p className="text-sm text-red-600">{error}</p>}

          <div>
            <label className="block text-sm font-medium mb-1">Display Name *</label>
            <input
              type="text"
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              placeholder={accountType === 'personal' ? 'My Personal WhatsApp' : 'Business WABA'}
              className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
            />
          </div>

          <div>
            <label className="block text-sm font-medium mb-1">Phone Number (E.164)</label>
            <input
              type="text"
              value={phoneNumber}
              onChange={(e) => setPhoneNumber(e.target.value)}
              placeholder="+919876543210"
              className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
            />
          </div>

          {accountType === 'business' && (
            <>
              <div>
                <label className="block text-sm font-medium mb-1">Meta Phone Number ID</label>
                <input
                  type="text"
                  value={phoneNumberId}
                  onChange={(e) => setPhoneNumberId(e.target.value)}
                  placeholder="Optional if set in META_PHONE_NUMBER_ID"
                  className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
                />
              </div>
              <div>
                <label className="block text-sm font-medium mb-1">Meta WABA ID</label>
                <input
                  type="text"
                  value={wabaId}
                  onChange={(e) => setWabaId(e.target.value)}
                  placeholder="Optional if set in META_WABA_ID"
                  className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
                />
              </div>
              <div>
                <label className="block text-sm font-medium mb-1">Meta Access Token</label>
                <input
                  type="password"
                  value={accessToken}
                  onChange={(e) => setAccessToken(e.target.value)}
                  placeholder="Encrypted at rest (optional if set in env)"
                  className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
                />
              </div>
            </>
          )}

          <button
            type="button"
            onClick={() => connectMutation.mutate()}
            disabled={connectMutation.isPending || !displayName.trim()}
            className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700 disabled:opacity-60"
          >
            <Link2 className="h-4 w-4" />
            {connectMutation.isPending ? 'Connecting...' : 'Connect Account'}
          </button>
        </div>

        <div className="space-y-4">
          <div className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900 space-y-3">
            <h2 className="text-base font-semibold">Connected Accounts</h2>
            {isLoading ? (
              <p className="text-sm text-slate-500">Loading accounts...</p>
            ) : accounts.length === 0 ? (
              <div className="py-6 text-center text-sm text-slate-500">
                <MessageSquare className="h-8 w-8 text-slate-300 mx-auto mb-2" />
                No WhatsApp accounts connected yet.
              </div>
            ) : (
              <div className="space-y-3">
                {accounts.map((acc) => (
                  <div
                    key={acc.id}
                    className="rounded-lg border border-slate-200 p-3.5 dark:border-slate-800 flex items-center justify-between gap-3"
                  >
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-medium text-sm">{acc.displayName}</span>
                        <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs capitalize dark:bg-slate-800">
                          {acc.accountType}
                        </span>
                        {acc.isConnected ? (
                          <CheckCircle2 className="h-4 w-4 text-emerald-500" />
                        ) : (
                          <span className="text-xs text-slate-400">Disconnected</span>
                        )}
                      </div>
                      {acc.phoneNumber && (
                        <p className="text-xs text-slate-500 mt-0.5">{acc.phoneNumber}</p>
                      )}
                    </div>
                    <div className="flex items-center gap-2">
                      {acc.accountType === 'business' && acc.isConnected && (
                        <button
                          type="button"
                          onClick={() => handleFetchTemplates(acc.id)}
                          className="rounded-lg border border-slate-300 px-2.5 py-1 text-xs font-medium dark:border-slate-700"
                        >
                          Sync Templates
                        </button>
                      )}
                      {acc.isConnected && (
                        <button
                          type="button"
                          onClick={() => disconnectMutation.mutate(acc.id)}
                          className="p-1.5 rounded-lg text-slate-400 hover:text-red-600"
                          title="Disconnect"
                        >
                          <Unlink className="h-4 w-4" />
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {metaTemplates.length > 0 && (
            <div className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900 space-y-2">
              <h3 className="text-sm font-semibold">Meta Business Templates</h3>
              <div className="divide-y divide-slate-100 dark:divide-slate-800 text-xs">
                {metaTemplates.map((t) => (
                  <div key={`${t.name}-${t.language}`} className="py-2 flex justify-between">
                    <span className="font-medium">
                      {t.name} ({t.language})
                    </span>
                    <span>{t.status}</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
