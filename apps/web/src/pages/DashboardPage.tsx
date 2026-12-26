import { useQuery } from '@tanstack/react-query';
import { AlertTriangle, Bell, Calendar, CheckCircle2, Clock, Users } from 'lucide-react';
import type {
  ApiResponse,
  BirthdayOverviewDTO,
  ContactDTO,
  HealthCheckResponse,
  PaginatedResponse,
  ScheduledMessageDTO,
} from '@birthdaywisher/shared-types';
import { useAuth } from '../context/AuthContext.tsx';
import { apiClient } from '../lib/api.ts';

export function DashboardPage() {
  const { user } = useAuth();

  const { data: health } = useQuery({
    queryKey: ['api-health'],
    queryFn: async () => {
      const res = await apiClient.get<ApiResponse<HealthCheckResponse>>('/health');
      return res.data.data;
    },
  });

  const { data: contactsSummary } = useQuery({
    queryKey: ['contacts-count'],
    queryFn: async () => {
      const res = await apiClient.get<ApiResponse<PaginatedResponse<ContactDTO>>>(
        '/contacts?limit=1'
      );
      return res.data.data?.pagination.total ?? 0;
    },
  });

  const { data: birthdayOverview } = useQuery({
    queryKey: ['birthdays-overview', 30],
    queryFn: async () => {
      const res = await apiClient.get<ApiResponse<BirthdayOverviewDTO>>('/birthdays/overview?days=30');
      return res.data.data;
    },
  });

  const { data: messagesSummary } = useQuery({
    queryKey: ['messages-dashboard-summary'],
    queryFn: async () => {
      const res = await apiClient.get<ApiResponse<PaginatedResponse<ScheduledMessageDTO>>>(
        '/messages?limit=100'
      );
      const items = res.data.data?.items ?? [];
      return {
        scheduled: items.filter((m) =>
          ['pending', 'awaiting_approval', 'queued', 'submitted'].includes(m.status)
        ).length,
        sent: items.filter((m) => ['sent', 'delivered', 'read'].includes(m.status)).length,
      };
    },
  });

  return (
    <div className="max-w-5xl mx-auto space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Welcome back, {user?.name}</h1>
        <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
          Timezone: <span className="font-medium">{user?.timezone}</span> · Default send time:{' '}
          <span className="font-medium">{user?.defaultSendTime}</span>
        </p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          {
            label: 'Total Contacts',
            value: String(contactsSummary ?? 0),
            icon: Users,
            note: 'Active contacts',
          },
          {
            label: 'Birthdays Today',
            value: String(birthdayOverview?.today.length ?? 0),
            icon: Calendar,
            note: `${birthdayOverview?.upcoming.length ?? 0} in next 30 days`,
          },
          {
            label: 'Scheduled / Pending',
            value: String(messagesSummary?.scheduled ?? 0),
            icon: Clock,
            note: `${messagesSummary?.sent ?? 0} sent / delivered`,
          },
          {
            label: 'Automation',
            value: user?.globalAutomationPaused ? 'Paused' : 'Active',
            icon: Bell,
            note: 'Configurable in Settings',
          },
        ].map((card) => {
          const Icon = card.icon;
          return (
            <div
              key={card.label}
              className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900"
            >
              <div className="flex items-center justify-between text-slate-500 dark:text-slate-400">
                <span className="text-xs font-medium uppercase tracking-wider">{card.label}</span>
                <Icon className="h-4 w-4" />
              </div>
              <div className="mt-2 text-2xl font-semibold">{card.value}</div>
              <div className="mt-1 text-xs text-slate-400">{card.note}</div>
            </div>
          );
        })}
      </div>

      {health && (
        <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900 flex items-center justify-between">
          <div className="flex items-center gap-3">
            {health.status === 'ok' ? (
              <CheckCircle2 className="h-5 w-5 text-emerald-500" />
            ) : (
              <AlertTriangle className="h-5 w-5 text-amber-500" />
            )}
            <div>
              <p className="text-sm font-medium">API Service: {health.status.toUpperCase()}</p>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                MongoDB: {health.dependencies.mongodb} · Redis: {health.dependencies.redis}
              </p>
            </div>
          </div>
          <span className="text-xs text-slate-400">v{health.version}</span>
        </div>
      )}
    </div>
  );
}
