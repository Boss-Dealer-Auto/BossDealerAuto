'use client';
import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { AdminShell } from '@/components/layout/admin-shell';
import { adminRequest } from '@/lib/admin-foundation';
import { workDate } from '@/components/admin/lead-work';
type RecordItem = {
  id: string;
  status: string;
  fullName?: string;
  reference?: string;
  subject?: string;
};
type Task = {
  id: string;
  title: string;
  dueAt: string;
  leadId?: string;
  lead?: { fullName: string };
};
type Work = {
  generatedAt: string;
  leads: RecordItem[];
  sellRequests: RecordItem[];
  imports: RecordItem[];
  cases: RecordItem[];
  followUps: Task[];
  customerFollowUps: Task[];
};
export default function MyWork() {
  const [data, setData] = useState<Work | null>(null),
    [error, setError] = useState(''),
    [loading, setLoading] = useState(true),
    [filter, setFilter] = useState('ALL');
  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      setData(await adminRequest<Work>('admin/work/mine'));
    } catch (cause) {
      setData(null);
      setError(cause instanceof Error ? cause.message : 'Could not load work.');
    } finally {
      setLoading(false);
    }
  }, []);
  useEffect(() => {
    const timer = setTimeout(() => void load(), 0);
    return () => clearTimeout(timer);
  }, [load]);
  const now = data ? Date.parse(data.generatedAt) : 0,
    day = data ? new Date(now + 3600000).toISOString().slice(0, 10) : '';
  const tasks = data
    ? [
        ...data.followUps.map((task) => ({
          ...task,
          kind: 'Lead',
          href: '/dev/admin/leads/' + task.leadId,
        })),
        ...data.customerFollowUps.map((task) => ({
          ...task,
          kind: 'Customer support',
          href: '/dev/admin/support/follow-ups?id=' + task.id,
        })),
      ].sort((a, b) => a.dueAt.localeCompare(b.dueAt))
    : [];
  const matches = (task: Task, key: string) =>
    key === 'ALL' ||
    (key === 'OVERDUE'
      ? Date.parse(task.dueAt) < now
      : key === 'TODAY'
        ? new Date(Date.parse(task.dueAt) + 3600000).toISOString().slice(0, 10) === day
        : Date.parse(task.dueAt) >= now);
  const groups = data
    ? [
        { title: 'Leads', items: data.leads, href: (id: string) => '/dev/admin/leads/' + id },
        {
          title: 'Sell requests',
          items: data.sellRequests,
          href: (id: string) => '/dev/admin/sell-requests/detail?id=' + id,
        },
        {
          title: 'Import requests',
          items: data.imports,
          href: (id: string) => '/dev/admin/import-requests/detail?id=' + id,
        },
        {
          title: 'Support cases',
          items: data.cases,
          href: (id: string) => '/dev/admin/support/cases?id=' + id,
        },
      ]
    : [];
  return (
    <AdminShell active="My Work">
      <div className="space-y-5">
        <header className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight text-brand-navy">My Work</h1>
            <p className="mt-1 text-sm text-slate-500">
              Your scheduled actions and open assignments. Times shown in Lagos.
            </p>
          </div>
          <button
            onClick={() => void load()}
            disabled={loading}
            className="rounded-md border border-slate-200 bg-white px-4 py-2 text-sm font-semibold disabled:opacity-50"
          >
            {loading ? 'Refreshing...' : 'Refresh'}
          </button>
        </header>
        {error && (
          <p role="alert" className="rounded-md bg-red-50 p-4 text-sm text-red-700">
            {error}
          </p>
        )}
        {!data && loading && (
          <p role="status" className="text-sm text-slate-500">
            Loading your work...
          </p>
        )}
        {data && (
          <>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              {(
                [
                  ['ALL', 'Pending actions'],
                  ['OVERDUE', 'Overdue'],
                  ['TODAY', 'Due today'],
                  ['UPCOMING', 'Upcoming'],
                ] as const
              ).map(([key, label]) => (
                <button
                  key={key}
                  aria-pressed={filter === key}
                  onClick={() => setFilter(key)}
                  className={
                    'rounded-lg border p-4 text-left ' +
                    (filter === key ? 'border-brand-blue bg-blue-50' : 'border-slate-200 bg-white')
                  }
                >
                  <span className="block text-xs text-slate-500">{label}</span>
                  <strong className="mt-2 block text-2xl text-brand-navy">
                    {tasks.filter((task) => matches(task, key)).length}
                  </strong>
                </button>
              ))}
            </div>
            <section className="rounded-lg border border-slate-200 bg-white">
              <h2 className="border-b border-slate-100 p-4 text-sm font-semibold text-brand-navy">
                Scheduled actions
              </h2>
              <ul className="divide-y divide-slate-100">
                {tasks
                  .filter((task) => matches(task, filter))
                  .map((task) => (
                    <li key={task.kind + task.id}>
                      <Link
                        href={task.href}
                        className="flex flex-wrap items-center justify-between gap-3 p-4 hover:bg-slate-50"
                      >
                        <div className="min-w-0">
                          <p className="break-words text-sm font-semibold text-brand-navy">
                            {task.title}
                          </p>
                          <p className="mt-1 text-xs text-slate-500">
                            {task.kind}
                            {'lead' in task && task.lead ? ' / ' + task.lead.fullName : ''}
                          </p>
                        </div>
                        <span
                          className={
                            'text-xs ' +
                            (Date.parse(task.dueAt) < now
                              ? 'font-semibold text-red-700'
                              : 'text-slate-500')
                          }
                        >
                          {Date.parse(task.dueAt) < now ? 'Overdue / ' : ''}
                          {workDate(task.dueAt)}
                        </span>
                      </Link>
                    </li>
                  ))}
              </ul>
              {!tasks.some((task) => matches(task, filter)) && (
                <p className="p-6 text-sm text-slate-500">No actions in this view.</p>
              )}
            </section>
            <div className="grid items-start gap-5 lg:grid-cols-2">
              {groups.map((group) => (
                <section key={group.title} className="rounded-lg border border-slate-200 bg-white">
                  <h2 className="flex justify-between border-b border-slate-100 p-4 text-sm font-semibold text-brand-navy">
                    {group.title}
                    <span className="text-slate-400">{group.items.length}</span>
                  </h2>
                  <ul className="divide-y divide-slate-100">
                    {group.items.map((item) => (
                      <li key={item.id}>
                        <Link
                          href={group.href(item.id)}
                          className="flex flex-wrap justify-between gap-2 p-4 hover:bg-slate-50"
                        >
                          <span className="min-w-0 break-words text-sm font-medium text-brand-navy">
                            {item.fullName || item.reference || item.subject}
                          </span>
                          <span className="text-xs capitalize text-slate-500">
                            {item.status.toLowerCase().replaceAll('_', ' ')}
                          </span>
                        </Link>
                      </li>
                    ))}
                  </ul>
                  {!group.items.length && (
                    <p className="p-5 text-sm text-slate-500">No open assignments.</p>
                  )}
                </section>
              ))}
            </div>
            <p className="text-xs text-slate-400">
              Up to 100 records per category. Refreshed {workDate(data.generatedAt)}.
            </p>
          </>
        )}
      </div>
    </AdminShell>
  );
}
