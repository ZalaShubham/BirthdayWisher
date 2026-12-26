import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import type { ApiResponse, BirthdayCalendarDTO } from '@birthdaywisher/shared-types';
import { apiClient } from '../lib/api.ts';

const MONTH_NAMES = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

export function BirthdayCalendarPage() {
  const now = new Date();
  const [year, setYear] = useState(now.getFullYear());
  const [month, setMonth] = useState(now.getMonth() + 1);

  const { data, isLoading } = useQuery({
    queryKey: ['birthday-calendar', year, month],
    queryFn: async () => {
      const res = await apiClient.get<ApiResponse<BirthdayCalendarDTO>>('/birthdays/calendar', {
        params: { year, month },
      });
      return res.data.data!;
    },
  });

  const firstWeekday = new Date(year, month - 1, 1).getDay();
  const daysInMonth = new Date(year, month, 0).getDate();

  const prevMonth = () => {
    if (month === 1) {
      setMonth(12);
      setYear((y) => y - 1);
    } else {
      setMonth((m) => m - 1);
    }
  };

  const nextMonth = () => {
    if (month === 12) {
      setMonth(1);
      setYear((y) => y + 1);
    } else {
      setMonth((m) => m + 1);
    }
  };

  const byDay = new Map<number, BirthdayCalendarDTO['occurrences']>();
  for (const occ of data?.occurrences ?? []) {
    const list = byDay.get(occ.effectiveDay) ?? [];
    list.push(occ);
    byDay.set(occ.effectiveDay, list);
  }

  return (
    <div className="max-w-6xl mx-auto space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Birthday Calendar</h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            {MONTH_NAMES[month - 1]} {year} {data ? `· ${data.timezone}` : ''}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={prevMonth}
            className="p-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900"
            aria-label="Previous month"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={nextMonth}
            className="p-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900"
            aria-label="Next month"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>
      </div>

      {isLoading ? (
        <div className="p-12 text-center text-sm text-slate-500">Loading calendar...</div>
      ) : (
        <div className="rounded-xl border border-slate-200 bg-white overflow-hidden dark:border-slate-800 dark:bg-slate-900">
          <div className="grid grid-cols-7 border-b border-slate-200 bg-slate-50 text-xs font-medium text-slate-500 dark:border-slate-800 dark:bg-slate-950/60">
            {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((d) => (
              <div key={d} className="px-3 py-2.5 text-center">
                {d}
              </div>
            ))}
          </div>

          <div className="grid grid-cols-7 divide-x divide-y divide-slate-100 dark:divide-slate-800">
            {Array.from({ length: firstWeekday }).map((_, idx) => (
              <div key={`empty-${idx}`} className="min-h-24 bg-slate-50/40 dark:bg-slate-950/20" />
            ))}
            {Array.from({ length: daysInMonth }).map((_, idx) => {
              const day = idx + 1;
              const isToday =
                year === now.getFullYear() &&
                month === now.getMonth() + 1 &&
                day === now.getDate();
              const items = byDay.get(day) ?? [];
              return (
                <div
                  key={day}
                  className={`min-h-24 p-2 space-y-1 ${
                    isToday ? 'bg-indigo-50/50 dark:bg-indigo-950/30' : ''
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span
                      className={`text-xs font-medium ${
                        isToday
                          ? 'inline-flex h-5 w-5 items-center justify-center rounded-full bg-indigo-600 text-white'
                          : 'text-slate-500'
                      }`}
                    >
                      {day}
                    </span>
                  </div>
                  {items.map((occ) => (
                    <Link
                      key={occ.contact.id}
                      to={`/contacts/${occ.contact.id}`}
                      className="block truncate rounded bg-indigo-50 px-1.5 py-0.5 text-xs font-medium text-indigo-700 hover:bg-indigo-100 dark:bg-indigo-950/60 dark:text-indigo-300"
                      title={`${occ.contact.fullName}${occ.turningAge !== null ? ` (${occ.turningAge})` : ''}`}
                    >
                      {occ.contact.firstName}
                    </Link>
                  ))}
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
