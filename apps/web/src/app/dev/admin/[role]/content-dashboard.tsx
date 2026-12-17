'use client';
import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import { Archive, BookOpen, ClipboardList, Inbox } from 'lucide-react';
import { BlogStatusBadge } from '@/components/admin/blog-status-badge';
import { AdminShell } from '@/components/layout/admin-shell';
import { StaffSession } from '@/components/admin/staff-session';
import { adminRequest, getStaffToken } from '@/lib/admin-foundation';
import type { ContentDashboardData } from '@/lib/dashboard';

export default function ContentDashboard() {
  const [data, setData] = useState<ContentDashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [revision, setRevision] = useState(0);
  const load = useCallback(async () => {
    setError('');
    if (!getStaffToken()) {
      setData(null);
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      setData(await adminRequest<ContentDashboardData>('admin/dashboard/content'));
    } catch (cause) {
      setData(null);
      setError(cause instanceof Error ? cause.message : 'Could not load your content dashboard.');
    } finally {
      setLoading(false);
    }
  }, []);
  useEffect(() => {
    const timer = setTimeout(() => {
      void load();
    }, 0);
    return () => clearTimeout(timer);
  }, [load, revision]);
  const cards = [
    { label: 'Published articles', value: data?.summary.published, icon: BookOpen },
    { label: 'Draft articles', value: data?.summary.draft, icon: ClipboardList },
    { label: 'Archived articles', value: data?.summary.archived, icon: Archive },
  ];
  return (
    <AdminShell role="content">
      <div className="space-y-5">
        <StaffSession onChange={() => setRevision((value) => value + 1)} />
        {error && (
          <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-700">
            {error}{' '}
            <button onClick={() => void load()} className="underline">
              Retry
            </button>
          </p>
        )}
        {loading && (
          <p role="status" className="text-sm text-slate-500">
            Loading content dashboard...
          </p>
        )}
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight text-brand-navy">
              Content workspace
            </h1>
            <p className="mt-3 text-sm text-slate-600">
              Manage articles and prepare content for publication.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              disabled={loading}
              onClick={() => void load()}
              className="min-h-10 rounded-md border border-slate-200 bg-white px-3 text-xs font-medium text-slate-600 hover:bg-slate-50 disabled:opacity-50"
            >
              {loading ? 'Refreshing...' : 'Refresh'}
            </button>
            <Link
              href="/dev/admin/blog/new"
              className="inline-flex min-h-10 items-center rounded-md bg-brand-navy px-4 text-sm font-semibold text-white hover:bg-brand-blue"
            >
              New article
            </Link>
          </div>
        </div>
        <section aria-label="Overview metrics" className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          {cards.map(({ label, value, icon: Icon }) => (
            <article key={label} className="rounded-lg border border-slate-200 bg-white p-5">
              <Icon className="mb-3 text-slate-400" size={21} />
              <h2 className="text-sm text-slate-600">{label}</h2>
              <p className="mt-1 text-2xl font-semibold text-brand-navy">
                {value ?? (loading ? '...' : '-')}
              </p>
              <Link
                href="/dev/admin/blog"
                className="mt-2 inline-block text-xs font-semibold text-brand-blue"
              >
                View articles
              </Link>
            </article>
          ))}
        </section>
        <div className="grid gap-5 xl:grid-cols-[minmax(0,1.5fr)_minmax(280px,1fr)]">
          <section className="rounded-lg border border-slate-200 bg-white p-6">
            <h2 className="text-sm font-semibold text-brand-navy">Recent articles</h2>
            <p className="mt-1 text-sm text-slate-500">
              Your team&apos;s five most recently updated articles.
            </p>
            {data?.recentPosts.length ? (
              <ul className="mt-5 divide-y divide-slate-100">
                {data.recentPosts.map((post) => (
                  <li
                    key={post.id}
                    className="flex flex-wrap items-center justify-between gap-3 py-4 text-sm"
                  >
                    <div>
                      <Link
                        href={`/dev/admin/blog/${post.id}`}
                        className="font-semibold text-brand-blue"
                      >
                        {post.title}
                      </Link>
                      <p className="mt-1 text-xs text-slate-500">
                        {post.category?.name ?? 'Uncategorised'} &middot;{' '}
                        {post.author?.fullName ?? 'Staff'} &middot;{' '}
                        {new Date(post.updatedAt).toLocaleDateString()}
                      </p>
                    </div>
                    <BlogStatusBadge status={post.status} />
                  </li>
                ))}
              </ul>
            ) : (
              <div className="mt-6 flex min-h-48 flex-col items-center justify-center rounded-lg border border-slate-100 text-center">
                <Inbox className="text-brand-blue" />
                <p className="mt-3 font-semibold text-brand-navy">
                  {loading
                    ? 'Loading articles...'
                    : error
                      ? 'Could not load articles'
                      : data
                        ? 'No articles yet'
                        : 'Sign in to view articles'}
                </p>
                <Link href="/dev/admin/blog" className="mt-2 text-sm font-semibold text-brand-blue">
                  Open blog workspace
                </Link>
              </div>
            )}
          </section>
          <section className="rounded-lg border border-slate-200 bg-white p-6">
            <h2 className="text-sm font-semibold text-brand-navy">Publishing workflow</h2>
            <p className="mt-1 text-sm text-slate-500">
              Current article statuses across the content team.
            </p>
            <div className="mt-4 divide-y divide-slate-100">
              {[
                ['Draft', data?.summary.draft],
                ['Published', data?.summary.published],
                ['Archived', data?.summary.archived],
              ].map(([label, count]) => (
                <div
                  key={String(label)}
                  className="flex items-center justify-between px-1 py-3 text-sm text-brand-navy"
                >
                  <Link href="/dev/admin/blog" className="text-brand-blue hover:underline">
                    {label}
                  </Link>
                  <span className="font-semibold">{count ?? '-'}</span>
                </div>
              ))}
            </div>
          </section>
        </div>
        <p className="border-t border-slate-200 pt-4 text-xs text-slate-400">
          Figures reflect the current team workspace. Open a record to review its details.
        </p>
      </div>
    </AdminShell>
  );
}
