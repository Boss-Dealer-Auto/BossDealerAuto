'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { ArrowRight, ArrowUpRight, BookOpen, Plus, RefreshCw, Search } from 'lucide-react';
import { AdminShell } from '@/components/layout/admin-shell';
import { BossSelect } from '@/components/shared/boss-select';
import { BlogStatusBadge, blogStatusLabels } from '@/components/admin/blog-status-badge';
import { blogRequest, type BlogList, type BlogStatus, type BlogSummary } from '@/lib/blog';

const filters: { label: string; value: BlogStatus | '' }[] = [
  { label: 'All posts', value: '' },
  { label: 'Drafts', value: 'DRAFT' },
  { label: 'Published', value: 'PUBLISHED' },
  { label: 'Archived', value: 'ARCHIVED' },
];
const control =
  'inline-flex min-h-10 items-center justify-center gap-2 rounded-md border border-slate-200 bg-white px-3 text-sm font-medium text-slate-600 hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-brand-blue disabled:opacity-50';
const columns = 'xl:grid-cols-[minmax(0,2fr)_minmax(0,0.8fr)_105px_100px_75px]';

export function BlogListScreen() {
  const [list, setList] = useState<BlogList | null>(null);
  const [summary, setSummary] = useState<BlogSummary | null>(null);
  const [query, setQuery] = useState('');
  const [status, setStatus] = useState('');
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const sequence = useRef(0);
  const load = useCallback(async () => {
    const current = ++sequence.current;
    setLoading(true);
    setError('');
    try {
      const params = new URLSearchParams({ page: String(page), pageSize: '20' });
      if (query.trim()) params.set('search', query.trim());
      if (status) params.set('status', status);
      const [posts, counts] = await Promise.all([
        blogRequest<BlogList>(`/posts?${params}`),
        blogRequest<BlogSummary>('/summary'),
      ]);
      if (current !== sequence.current) return;
      setList(posts);
      setSummary(counts);
    } catch (cause) {
      if (current !== sequence.current) return;
      setList(null);
      setError(cause instanceof Error ? cause.message : 'Could not load posts.');
    } finally {
      if (current === sequence.current) setLoading(false);
    }
  }, [query, status, page]);
  useEffect(() => {
    const timer = setTimeout(() => {
      void load();
    }, 250);
    return () => {
      clearTimeout(timer);
      sequence.current += 1;
    };
  }, [load]);
  function filter(next: string) {
    if (next !== status || page !== 1) setLoading(true);
    setStatus(next);
    setPage(1);
  }
  function clear() {
    if (query) setLoading(true);
    setQuery('');
    filter('');
  }
  return (
    <AdminShell active="Blog">
      <div className="space-y-5">
        <header className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight text-brand-navy">
              Blog workspace
            </h1>
            <p className="mt-1 text-sm text-slate-500">
              Draft, edit and publish stories for the customer website.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              aria-label="Refresh posts"
              disabled={loading}
              onClick={() => void load()}
              className={control}
            >
              <RefreshCw size={16} className={loading ? 'animate-spin' : ''} />
            </button>
            <Link
              href="/dev/admin/blog/new"
              className="inline-flex min-h-10 items-center gap-2 rounded-md bg-brand-navy px-4 text-sm font-semibold text-white hover:bg-brand-blue focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-blue"
            >
              <Plus size={16} />
              New post
            </Link>
          </div>
        </header>
        <section
          aria-label="Filter posts by status"
          className="grid grid-cols-2 gap-px overflow-hidden rounded-lg border border-slate-200 bg-slate-200 lg:grid-cols-4"
        >
          {filters.map((item) => (
            <button
              key={item.value}
              type="button"
              aria-pressed={status === item.value}
              onClick={() => filter(item.value)}
              className={`border-b-2 px-4 py-3 text-left focus-visible:z-10 focus-visible:outline-2 focus-visible:outline-brand-blue ${status === item.value ? 'border-brand-blue bg-blue-50/70' : 'border-transparent bg-white hover:bg-slate-50'}`}
            >
              <span className="text-xs text-slate-500">{item.label}</span>
              <strong className="mt-1 block text-xl font-semibold tabular-nums text-brand-navy">
                {summary
                  ? (item.value ? summary.counts[item.value] : summary.total).toLocaleString()
                  : '-'}
              </strong>
            </button>
          ))}
        </section>
        {error && (
          <div
            role="alert"
            className="flex flex-wrap justify-between gap-3 rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700"
          >
            <span>{error}</span>
            <button type="button" onClick={() => void load()} className="font-semibold underline">
              Retry
            </button>
          </div>
        )}
        <section
          aria-labelledby="posts-heading"
          className="rounded-lg border border-slate-200 bg-white"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 px-5 py-4">
            <h2 id="posts-heading" className="text-sm font-semibold text-brand-navy">
              {status ? blogStatusLabels[status as BlogStatus] : 'All articles'}
              <span className="ml-2 font-normal text-slate-400">
                {loading
                  ? 'Updating...'
                  : list
                    ? `${list.total.toLocaleString()} ${list.total === 1 ? 'post' : 'posts'}`
                    : 'Unavailable'}
              </span>
            </h2>
            <Link
              href="/blog"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 text-xs text-slate-500 hover:text-brand-blue"
            >
              View public blog
              <ArrowUpRight size={13} />
            </Link>
          </div>
          <div className="flex flex-wrap items-center gap-3 border-b border-slate-100 p-4 sm:px-5">
            <label className="flex min-w-0 basis-full items-center gap-2 rounded-md border border-slate-200 px-3 text-slate-400 focus-within:border-brand-blue focus-within:ring-2 focus-within:ring-brand-blue/15 sm:min-w-60 sm:flex-1 sm:basis-auto">
              <Search size={16} aria-hidden="true" />
              <span className="sr-only">Search posts</span>
              <input
                value={query}
                onChange={(event) => {
                  setQuery(event.target.value);
                  setPage(1);
                  setLoading(true);
                }}
                maxLength={100}
                placeholder="Search posts"
                className="h-11 min-w-0 w-full bg-transparent text-sm text-slate-700 outline-none"
              />
            </label>
            <BossSelect
              aria-label="Filter post status"
              value={status}
              onChange={(event) => filter(event.target.value)}
              className="sm:w-44"
            >
              {filters.map((item) => (
                <option key={item.value} value={item.value}>
                  {item.label}
                </option>
              ))}
            </BossSelect>
            {(query || status) && (
              <button
                type="button"
                onClick={clear}
                className="min-h-10 text-xs font-semibold text-brand-blue hover:underline"
              >
                Clear filters
              </button>
            )}
          </div>
          <div aria-busy={loading}>
            {loading ? (
              <div role="status" className="space-y-4 p-5">
                <span className="sr-only">Loading posts</span>
                {[0, 1, 2].map((item) => (
                  <div key={item} className="flex animate-pulse gap-4 motion-reduce:animate-none">
                    <div className="h-16 w-24 shrink-0 rounded bg-slate-100" />
                    <div className="flex-1 space-y-3">
                      <div className="h-3 w-2/3 rounded bg-slate-100" />
                      <div className="h-3 w-1/3 rounded bg-slate-100" />
                    </div>
                  </div>
                ))}
              </div>
            ) : list?.items.length ? (
              <>
                <div
                  aria-hidden="true"
                  className={`hidden gap-4 border-b border-slate-100 bg-slate-50 px-5 py-3 text-xs text-slate-500 xl:grid ${columns}`}
                >
                  <span>Article</span>
                  <span>Author</span>
                  <span>Status</span>
                  <span>Updated</span>
                  <span className="text-right">Edit</span>
                </div>
                <ul className="divide-y divide-slate-100">
                  {list.items.map((post) => (
                    <li
                      key={post.id}
                      className={`grid grid-cols-2 gap-4 p-5 text-sm hover:bg-slate-50/60 xl:items-center ${columns}`}
                    >
                      <div className="col-span-2 flex min-w-0 items-center gap-3 xl:col-span-1">
                        <Link
                          href={`/dev/admin/blog/${post.id}`}
                          aria-label={`Edit ${post.title}`}
                          className="relative flex h-16 w-24 shrink-0 items-center justify-center overflow-hidden rounded-md bg-slate-100 focus-visible:outline-2 focus-visible:outline-brand-blue"
                        >
                          {post.featuredImageUrl ? (
                            <Image
                              src={post.featuredImageUrl}
                              alt=""
                              fill
                              sizes="96px"
                              unoptimized
                              className="object-cover"
                            />
                          ) : (
                            <BookOpen size={23} className="text-slate-300" />
                          )}
                        </Link>
                        <div className="min-w-0">
                          <Link
                            href={`/dev/admin/blog/${post.id}`}
                            className="font-semibold text-brand-navy hover:text-brand-blue hover:underline"
                          >
                            {post.title}
                          </Link>
                          <p className="mt-1 text-xs text-slate-400">
                            {post.category?.name || 'Uncategorised'}
                          </p>
                          <p className="mt-1 line-clamp-2 text-xs leading-5 text-slate-500">
                            {post.excerpt || 'No excerpt added'}
                          </p>
                        </div>
                      </div>
                      <div className="min-w-0">
                        <span className="mb-1 block text-[10px] text-slate-400 xl:hidden">
                          Author
                        </span>
                        <span className="break-words text-xs text-slate-500">
                          {post.author?.fullName || 'Staff'}
                        </span>
                      </div>
                      <div>
                        <BlogStatusBadge status={post.status} />
                      </div>
                      <div>
                        <span className="mb-1 block text-[10px] text-slate-400 xl:hidden">
                          Updated
                        </span>
                        <time dateTime={post.updatedAt} className="text-xs text-slate-400">
                          {new Date(post.updatedAt).toLocaleDateString('en-GB', {
                            timeZone: 'Africa/Lagos',
                            day: 'numeric',
                            month: 'short',
                            year: 'numeric',
                          })}
                        </time>
                      </div>
                      <Link
                        href={`/dev/admin/blog/${post.id}`}
                        className="inline-flex min-h-9 items-center justify-end gap-1 text-xs font-medium text-brand-blue hover:underline xl:justify-self-end"
                      >
                        Edit post
                        <ArrowRight size={13} />
                      </Link>
                    </li>
                  ))}
                </ul>
              </>
            ) : (
              <div className="flex min-h-60 flex-col items-center justify-center px-5 py-10 text-center">
                <BookOpen size={30} className="mb-3 text-slate-300" />
                <h3 className="text-sm font-semibold text-brand-navy">
                  {error
                    ? 'Posts unavailable'
                    : query || status
                      ? 'No matching posts'
                      : 'Your first story starts here'}
                </h3>
                <p className="mt-2 max-w-sm text-sm text-slate-500">
                  {error
                    ? 'Retry loading posts to continue.'
                    : query || status
                      ? 'Try another search or clear the filters.'
                      : 'Create a draft, add your article and preview it before publishing.'}
                </p>
                {!error &&
                  (query || status ? (
                    <button type="button" onClick={clear} className={`${control} mt-4`}>
                      Clear filters
                    </button>
                  ) : (
                    <Link href="/dev/admin/blog/new" className={`${control} mt-4`}>
                      <Plus size={15} />
                      Create a draft
                    </Link>
                  ))}
              </div>
            )}
          </div>
          {list && !loading && list.total > 0 && (
            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 px-5 py-4 text-xs text-slate-500">
              <span>
                Showing {(list.page - 1) * list.pageSize + 1}–
                {Math.min(list.page * list.pageSize, list.total)} of {list.total.toLocaleString()}
              </span>
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  disabled={page <= 1}
                  onClick={() => {
                    setPage((value) => value - 1);
                    setLoading(true);
                  }}
                  className={control}
                >
                  Previous
                </button>
                <span>
                  Page {list.page} of {Math.ceil(list.total / list.pageSize)}
                </span>
                <button
                  type="button"
                  disabled={page * list.pageSize >= list.total}
                  onClick={() => {
                    setPage((value) => value + 1);
                    setLoading(true);
                  }}
                  className={control}
                >
                  Next
                </button>
              </div>
            </div>
          )}
        </section>
      </div>
    </AdminShell>
  );
}
