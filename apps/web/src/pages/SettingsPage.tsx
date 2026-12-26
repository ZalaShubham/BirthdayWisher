import { useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import { LEAP_YEAR_FALLBACKS, type LeapYearFallback } from '@birthdaywisher/constants';
import type { ApiResponse, UserDTO } from '@birthdaywisher/shared-types';
import { useAuth } from '../context/AuthContext.tsx';
import { apiClient } from '../lib/api.ts';

const COMMON_TIMEZONES = [
  'Asia/Kolkata',
  'UTC',
  'America/New_York',
  'America/Los_Angeles',
  'Europe/London',
  'Europe/Berlin',
  'Asia/Dubai',
  'Asia/Singapore',
  'Australia/Sydney',
];

export function SettingsPage() {
  const { user, setUser } = useAuth();
  const [timezone, setTimezone] = useState(user?.timezone ?? 'Asia/Kolkata');
  const [defaultSendTime, setDefaultSendTime] = useState(user?.defaultSendTime ?? '08:00');
  const [leapYearFallback, setLeapYearFallback] = useState<LeapYearFallback>(
    user?.leapYearFallback ?? 'feb_28'
  );
  const [globalAutomationPaused, setGlobalAutomationPaused] = useState(
    user?.globalAutomationPaused ?? false
  );
  const [savedMsg, setSavedMsg] = useState<string | null>(null);

  const mutation = useMutation({
    mutationFn: async () => {
      const res = await apiClient.patch<ApiResponse<UserDTO>>('/users/me', {
        timezone,
        defaultSendTime,
        leapYearFallback,
        globalAutomationPaused,
      });
      return res.data.data!;
    },
    onSuccess: (updated) => {
      setUser(updated);
      setSavedMsg('Settings saved.');
    },
  });

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Account & Birthday Settings</h1>
        <p className="text-sm text-slate-500 dark:text-slate-400">
          Configure your timezone, default birthday send time, and automation controls.
        </p>
      </div>

      <div className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900 space-y-5">
        <div>
          <label className="block text-sm font-medium mb-1.5" htmlFor="tz">
            Timezone
          </label>
          <select
            id="tz"
            value={timezone}
            onChange={(e) => setTimezone(e.target.value)}
            className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
          >
            {COMMON_TIMEZONES.map((tz) => (
              <option key={tz} value={tz}>
                {tz}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="block text-sm font-medium mb-1.5" htmlFor="send-time">
            Default Birthday Send Time (24h)
          </label>
          <input
            id="send-time"
            type="time"
            value={defaultSendTime}
            onChange={(e) => setDefaultSendTime(e.target.value)}
            className="w-full sm:w-48 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
          />
        </div>

        <div>
          <label className="block text-sm font-medium mb-1.5" htmlFor="leap-year">
            February 29 Leap-Year Fallback
          </label>
          <select
            id="leap-year"
            value={leapYearFallback}
            onChange={(e) => setLeapYearFallback(e.target.value as LeapYearFallback)}
            className="w-full sm:w-64 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
          >
            {LEAP_YEAR_FALLBACKS.map((fb) => (
              <option key={fb} value={fb}>
                {fb === 'feb_28' ? 'February 28 (Default)' : 'March 1'}
              </option>
            ))}
          </select>
        </div>

        <label className="flex items-center gap-3 pt-2 cursor-pointer">
          <input
            type="checkbox"
            checked={globalAutomationPaused}
            onChange={(e) => setGlobalAutomationPaused(e.target.checked)}
            className="h-4 w-4 rounded border-slate-300 text-indigo-600"
          />
          <div>
            <span className="text-sm font-medium">Pause all birthday automation</span>
            <p className="text-xs text-slate-500">
              When enabled, no automated birthday messages will be queued.
            </p>
          </div>
        </label>

        {savedMsg && <p className="text-sm text-emerald-600">{savedMsg}</p>}

        <button
          type="button"
          onClick={() => {
            setSavedMsg(null);
            mutation.mutate();
          }}
          disabled={mutation.isPending}
          className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700 disabled:opacity-60"
        >
          {mutation.isPending ? 'Saving...' : 'Save settings'}
        </button>
      </div>
    </div>
  );
}
