import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { Cake, CalendarDays, Clock } from 'lucide-react';
import type {
  ApiResponse,
  BirthdayOccurrenceDTO,
  BirthdayOverviewDTO,
} from '@birthdaywisher/shared-types';
import { apiClient } from '../lib/api.ts';

function OccurrenceCard({ item }: { item: BirthdayOccurrenceDTO }) {
  return (
    <Link
      to={`/contacts/${item.contact.id}`}
      className="flex items-center justify-between rounded-xl border border-slate-200 bg-white p-4 hover:border-indigo-400 transition-colors dark:border-slate-800 dark:bg-slate-900"
    >
      <div className="flex items-center gap-3.5 min-w-0">
        <div className="h-10 w-10 rounded-full bg-indigo-50 text-indigo-600 dark:bg-indigo-950/60 dark:text-indigo-300 flex items-center justify-center shrink-0">
          <Cake className="h-5 w-5" />
        </div>
        <div className="min-w-0">
          <p className="font-medium truncate">{item.contact.fullName}</p>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {item.effectiveMonth}/{item.effectiveDay}
            {item.turningAge !== null ? ` · Turning ${item.turningAge}` : ''} ·{' '}
            <span className="inline-flex items-center gap-1">
              <Clock className="h-3 w-3 inline" /> {item.effectiveSendTime}
            </span>
          </p>
        </div>
      </div>

      <span
        className={`rounded-full px-2.5 py-1 text-xs font-medium shrink-0 ${
          item.daysUntil === 0
            ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300'
            : item.daysUntil === 1
              ? 'bg-amber-100 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300'
              : 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300'
        }`}
      >
        {item.daysUntil === 0
          ? 'Today'
          : item.daysUntil === 1
            ? 'Tomorrow'
            : `In ${item.daysUntil} days`}
      </span>
    </Link>
  );
}

export function UpcomingBirthdaysPage() {
  const [days, setDays] = useState(30);

  const { data, isLoading, isError } = useQuery({
    queryKey: ['birthdays-overview', days],
    queryFn: async () => {
      const res = await apiClient.get<ApiResponse<BirthdayOverviewDTO>>('/birthdays/overview', {
        params: { days },
      });
      return res.data.data!;
    },
  });

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Upcoming Birthdays</h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            {data ? `Calculated in ${data.timezone} (today: ${data.localDate})` : 'Loading...'}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <select
            value={days}
            onChange={(e) => setDays(Number(e.target.value))}
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900"
          >
            <option value={7}>Next 7 days</option>
            <option value={30}>Next 30 days</option>
            <option value={90}>Next 90 days</option>
            <option value={365}>Full year</option>
          </select>
          <Link
            to="/birthdays/calendar"
            className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm font-medium dark:border-slate-700 dark:bg-slate-900"
          >
            <CalendarDays className="h-4 w-4" />
            Calendar View
          </Link>
        </div>
      </div>

      {isLoading ? (
        <div className="p-10 text-center text-sm text-slate-500">Loading birthdays...</div>
      ) : isError || !data ? (
        <div className="p-10 text-center text-sm text-red-600">
          Failed to load upcoming birthdays.
        </div>
      ) : data.upcoming.length === 0 ? (
        <div className="rounded-xl border border-slate-200 bg-white p-12 text-center dark:border-slate-800 dark:bg-slate-900 space-y-2">
          <Cake className="h-10 w-10 text-slate-300 mx-auto" />
          <p className="text-sm font-medium">No birthdays in the next {days} days</p>
          <p className="text-xs text-slate-500">
            Add contacts or expand the date range to see more birthdays.
          </p>
        </div>
      ) : (
        <div className="space-y-6">
          {data.today.length > 0 && (
            <section className="space-y-3">
              <h2 className="text-sm font-semibold uppercase tracking-wider text-emerald-600">
                Today ({data.today.length})
              </h2>
              <div className="space-y-2.5">
                {data.today.map((item) => (
                  <OccurrenceCard key={item.contact.id} item={item} />
                ))}
              </div>
            </section>
          )}

          {data.tomorrow.length > 0 && (
            <section className="space-y-3">
              <h2 className="text-sm font-semibold uppercase tracking-wider text-amber-600">
                Tomorrow ({data.tomorrow.length})
              </h2>
              <div className="space-y-2.5">
                {data.tomorrow.map((item) => (
                  <OccurrenceCard key={item.contact.id} item={item} />
                ))}
              </div>
            </section>
          )}

          <section className="space-y-3">
            <h2 className="text-sm font-semibold uppercase tracking-wider text-slate-500">
              Next {days} Days ({data.upcoming.length})
            </h2>
            <div className="space-y-2.5">
              {data.upcoming.map((item) => (
                <OccurrenceCard key={item.contact.id} item={item} />
              ))}
            </div>
          </section>
        </div>
      )}
    </div>
  );
}
