'use client';

import { BossSelect } from '@/components/shared/boss-select';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowLeft, ArrowUpRight, Eye, FilePenLine, ImageIcon } from 'lucide-react';
import { BlogStatusBadge } from '@/components/admin/blog-status-badge';
import { AdminShell } from '@/components/layout/admin-shell';
import { blogRequest, type BlogCategory, type BlogPost, type BlogStatus } from '@/lib/blog';

const field =
  'min-w-0 w-full rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm text-brand-navy outline-none focus:border-brand-blue focus:ring-2 focus:ring-brand-blue/15';
const label = 'mb-2 block text-sm font-semibold text-brand-navy';

export function BlogEditor({ id }: { id?: string }) {
  const router = useRouter();
  const [postId, setPostId] = useState(id ?? '');
  const [status, setStatus] = useState<BlogStatus>('DRAFT');
  const [categories, setCategories] = useState<BlogCategory[]>([]);
  const [categoryId, setCategoryId] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [uploading, setUploading] = useState(false);
  const [title, setTitle] = useState('');
  const [slug, setSlug] = useState('');
  const [liveSlug, setLiveSlug] = useState('');
  const [editedSlug, setEditedSlug] = useState(false);
  const [excerpt, setExcerpt] = useState('');
  const [content, setContent] = useState('');
  const [image, setImage] = useState('');
  const [seoTitle, setSeoTitle] = useState('');
  const [metaDescription, setMetaDescription] = useState('');
  const [preview, setPreview] = useState(false);
  const [loading, setLoading] = useState(Boolean(id));
  const [loadError, setLoadError] = useState('');
  const [revision, setRevision] = useState(0);
  const [savedAt, setSavedAt] = useState('');
  const operation = useRef(false);
  const words = content.trim() ? content.trim().split(/\s+/).length : 0;
  const readingMinutes = Math.max(1, Math.ceil(words / 200));
  useEffect(() => {
    let active = true;
    void blogRequest<BlogCategory[]>('/categories')
      .then((items) => {
        if (active) setCategories(items);
      })
      .catch((cause) => {
        if (active) setError(cause instanceof Error ? cause.message : 'Could not load categories');
      });
    if (id) {
      queueMicrotask(() => {
        if (active) {
          setLoading(true);
          setLoadError('');
        }
      });
      void blogRequest<BlogPost>(`/posts/${encodeURIComponent(id)}`)
        .then((post) => {
          if (!active) return;
          setTitle(post.title);
          setSlug(post.slug);
          setLiveSlug(post.slug);
          setEditedSlug(true);
          setExcerpt(post.excerpt ?? '');
          setContent(post.content ?? '');
          setImage(post.featuredImageUrl ?? '');
          setCategoryId(post.categoryId ?? '');
          setSeoTitle(post.seoTitle ?? '');
          setMetaDescription(post.metaDescription ?? '');
          setStatus(post.status);
          setPostId(post.id);
          setSavedAt(post.updatedAt);
          setLiveSlug(post.slug);
        })
        .catch((cause) => {
          if (active) setLoadError(cause instanceof Error ? cause.message : 'Could not load post');
        })
        .finally(() => {
          if (active) setLoading(false);
        });
    }
    return () => {
      active = false;
    };
  }, [id, revision]);
  const fields = () => ({
    title: title.trim(),
    slug: slug.trim(),
    excerpt: excerpt.trim() || null,
    content: content.trim() || null,
    featuredImageUrl: image.trim() || null,
    categoryId: categoryId || null,
    seoTitle: seoTitle.trim() || null,
    metaDescription: metaDescription.trim() || null,
  });
  async function save(publish = false) {
    if (operation.current || loading || loadError) return;
    if (!title.trim() || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug.trim())) {
      setError('Enter a title and a lowercase URL slug using letters, numbers and hyphens.');
      return;
    }
    if (publish && (!excerpt.trim() || !content.trim())) {
      setError('An excerpt and body are required to publish.');
      return;
    }
    operation.current = true;
    setSaving(true);
    setError('');
    setMessage('');
    try {
      const post = await blogRequest<BlogPost>(
        postId ? `/posts/${encodeURIComponent(postId)}` : '/posts',
        { method: postId ? 'PATCH' : 'POST', body: JSON.stringify(fields()) },
      );
      setPostId(post.id);
      setSavedAt(post.updatedAt);
      setLiveSlug(post.slug);
      if (publish) {
        await blogRequest(`/posts/${encodeURIComponent(post.id)}/status`, {
          method: 'PATCH',
          body: JSON.stringify({ status: 'PUBLISHED' }),
        });
        setStatus('PUBLISHED');
      }
      setMessage(publish ? 'Post published.' : 'Post saved.');
      if (!id) router.replace(`/dev/admin/blog/${post.id}`);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not save post');
    } finally {
      operation.current = false;
      setSaving(false);
    }
  }
  async function changeStatus(next: BlogStatus) {
    if (!postId || operation.current || loading || loadError) return;
    operation.current = true;
    setSaving(true);
    setError('');
    setMessage('');
    try {
      await blogRequest(`/posts/${encodeURIComponent(postId)}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status: next }),
      });
      setStatus(next);
      setMessage(`Post ${next.toLowerCase()}.`);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not change status');
    } finally {
      operation.current = false;
      setSaving(false);
    }
  }
  async function uploadImage(file: File | undefined) {
    if (!file || operation.current || loading || loadError) return;
    if (
      !['image/jpeg', 'image/png', 'image/webp'].includes(file.type) ||
      file.size < 1 ||
      file.size > 5 * 1024 * 1024
    ) {
      setError('Choose a JPEG, PNG or WebP image under 5 MB.');
      return;
    }
    operation.current = true;
    setUploading(true);
    setError('');
    try {
      const form = new FormData();
      form.set('file', file);
      const result = await blogRequest<{ url: string; publicId: string }>('/images', {
        method: 'POST',
        body: form,
      });
      setImage(result.url);
      setMessage('Image uploaded. Save the post to use it.');
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not upload image');
    } finally {
      operation.current = false;
      setUploading(false);
    }
  }
  function changeTitle(value: string) {
    setTitle(value);
    if (!editedSlug)
      setSlug(
        value
          .toLowerCase()
          .trim()
          .replace(/[^a-z0-9]+/g, '-')
          .replace(/^-|-$/g, ''),
      );
  }
  if (loading || loadError)
    return (
      <AdminShell active="Blog">
        <div className="space-y-5">
          <Link
            href="/dev/admin/blog"
            className="inline-flex items-center gap-2 text-sm text-brand-blue"
          >
            <ArrowLeft size={15} />
            Back to posts
          </Link>
          <h1 className="text-2xl font-semibold text-brand-navy">Edit post</h1>
          {loadError ? (
            <div
              role="alert"
              className="rounded-lg border border-red-200 bg-red-50 p-5 text-sm text-red-700"
            >
              <p>{loadError}</p>
              <button
                type="button"
                onClick={() => setRevision((value) => value + 1)}
                className="mt-3 min-h-10 font-semibold underline"
              >
                Retry loading post
              </button>
            </div>
          ) : (
            <p
              role="status"
              className="rounded-lg border border-slate-200 bg-white p-8 text-sm text-slate-500"
            >
              Loading article...
            </p>
          )}
        </div>
      </AdminShell>
    );
  return (
    <AdminShell active="Blog">
      <div className="space-y-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <Link
              href="/dev/admin/blog"
              className="inline-flex items-center gap-2 text-sm text-slate-500 hover:text-brand-blue"
            >
              <ArrowLeft size={16} />
              Back to posts
            </Link>
            <h1 className="mt-3 text-2xl font-semibold tracking-tight text-brand-navy">
              {postId ? 'Edit post' : 'Create a post'}
            </h1>
            <p className="mt-2 text-sm text-slate-500">
              Write your story and check how it will read before publishing.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={saving || uploading}
              onClick={() => void save()}
              className="inline-flex min-h-10 items-center gap-2 rounded-md bg-brand-navy px-4 text-sm font-semibold text-white hover:bg-brand-blue disabled:opacity-50"
            >
              {saving ? 'Saving...' : postId ? 'Save changes' : 'Save draft'}
            </button>
            <button
              type="button"
              onClick={() => setPreview(!preview)}
              aria-pressed={preview}
              className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-brand-navy hover:bg-slate-50"
            >
              <Eye size={17} />
              {preview ? 'Back to editor' : 'Preview post'}
            </button>
          </div>
        </div>
        {error && (
          <p role="alert" className="rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700">
            {error}
          </p>
        )}
        {message && (
          <p role="status" className="rounded-lg bg-green-50 px-4 py-3 text-sm text-green-700">
            {message}
          </p>
        )}
        <fieldset disabled={saving || uploading} className="min-w-0">
          {preview ? (
            <article className="mx-auto max-w-3xl rounded-lg border border-slate-200 bg-white p-6 sm:p-10">
              <p className="text-xs font-semibold uppercase tracking-widest text-brand-blue">
                Article preview
              </p>
              {image && (
                <div
                  role="img"
                  aria-label="Featured article"
                  className="mt-6 h-72 rounded-lg bg-slate-100 bg-cover bg-center"
                  style={{ backgroundImage: `url(${JSON.stringify(image)})` }}
                />
              )}
              <h2 className="mt-6 text-2xl font-semibold tracking-tight text-brand-navy">
                {title || 'Your article title'}
              </h2>
              <p className="mt-3 text-base text-slate-500">
                {excerpt || 'Your introduction will appear here.'}
              </p>
              <div className="mt-8 whitespace-pre-wrap border-t border-slate-100 pt-6 text-sm leading-8 text-slate-700">
                {content || 'Start writing in the editor to see the article here.'}
              </div>
            </article>
          ) : (
            <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_320px]">
              <div className="space-y-5">
                <section className="space-y-5 rounded-lg border border-slate-200 bg-white p-5 sm:p-7">
                  <h2 className="text-sm font-semibold text-brand-navy">Article</h2>
                  <div>
                    <label htmlFor="blog-title" className={label}>
                      Title
                    </label>
                    <input
                      id="blog-title"
                      className={field}
                      maxLength={240}
                      value={title}
                      onChange={(e) => changeTitle(e.target.value)}
                      placeholder="Give this story a clear title"
                    />
                  </div>
                  <div>
                    <label htmlFor="blog-slug" className={label}>
                      URL slug
                    </label>
                    <div className="flex items-center gap-2">
                      <span className="shrink-0 text-sm text-slate-500">/blog/</span>
                      <input
                        id="blog-slug"
                        className={field}
                        maxLength={260}
                        value={slug}
                        onChange={(e) => {
                          setEditedSlug(true);
                          setSlug(e.target.value);
                        }}
                        placeholder="article-url"
                      />
                    </div>
                  </div>
                  <div>
                    <label htmlFor="blog-excerpt" className={label}>
                      Excerpt
                    </label>
                    <textarea
                      id="blog-excerpt"
                      className={field}
                      rows={3}
                      value={excerpt}
                      onChange={(e) => setExcerpt(e.target.value)}
                      placeholder="A short introduction for the post list"
                    />
                  </div>
                  <div>
                    <label htmlFor="blog-body" className={label}>
                      Body
                    </label>
                    <textarea
                      id="blog-body"
                      className={field}
                      rows={17}
                      value={content}
                      onChange={(e) => setContent(e.target.value)}
                      placeholder="Write your article here…"
                    />
                    <p className="mt-2 text-xs text-slate-500">
                      {words.toLocaleString()} words - About {readingMinutes} min read. Paragraphs
                      and line breaks appear as written.
                    </p>
                  </div>
                </section>
                <section className="space-y-5 rounded-lg border border-slate-200 bg-white p-5 sm:p-7">
                  <h2 className="text-sm font-semibold text-brand-navy">Search appearance</h2>
                  <div>
                    <label htmlFor="blog-seo" className={label}>
                      SEO title
                    </label>
                    <input
                      id="blog-seo"
                      className={field}
                      value={seoTitle}
                      maxLength={240}
                      onChange={(e) => setSeoTitle(e.target.value)}
                      placeholder={title || 'Title for search results'}
                    />
                  </div>
                  <div>
                    <label htmlFor="blog-meta" className={label}>
                      Meta description
                    </label>
                    <textarea
                      id="blog-meta"
                      className={field}
                      rows={3}
                      maxLength={500}
                      value={metaDescription}
                      onChange={(e) => setMetaDescription(e.target.value)}
                      placeholder="Brief description for search results"
                    />
                    <p className="mt-1 text-right text-xs text-slate-400">
                      {metaDescription.length}/500
                    </p>
                  </div>
                </section>
              </div>
              <aside className="space-y-5">
                <section className="rounded-lg border border-slate-200 bg-white p-5">
                  <h2 className="font-semibold text-brand-navy">Publishing</h2>
                  <div className="mt-4 flex items-center justify-between text-sm">
                    <span className="text-slate-500">Status</span>
                    <BlogStatusBadge status={status} />
                  </div>
                  <p className="mt-3 text-xs leading-5 text-slate-500">
                    {status === 'PUBLISHED'
                      ? 'Saved changes update the public article.'
                      : status === 'ARCHIVED'
                        ? 'Archived posts are hidden from the public blog.'
                        : 'Drafts are visible only in the staff workspace.'}
                  </p>
                  {savedAt && (
                    <p className="mt-2 text-xs text-slate-400">
                      Last saved{' '}
                      {new Date(savedAt).toLocaleString('en-GB', {
                        timeZone: 'Africa/Lagos',
                        dateStyle: 'medium',
                        timeStyle: 'short',
                      })}{' '}
                      (Lagos)
                    </p>
                  )}
                  {postId && status === 'PUBLISHED' && (
                    <Link
                      href={`/blog/${liveSlug}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="mt-3 inline-flex items-center gap-1 text-xs font-medium text-brand-blue hover:underline"
                    >
                      View live article
                      <ArrowUpRight size={13} />
                    </Link>
                  )}
                  <button
                    type="button"
                    disabled={saving || uploading}
                    onClick={() => void save()}
                    className="mt-5 w-full rounded-lg bg-brand-navy hover:bg-brand-blue px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-50"
                  >
                    {saving ? 'Saving…' : postId ? 'Save changes' : 'Save draft'}
                  </button>
                  {status !== 'PUBLISHED' && (
                    <button
                      type="button"
                      disabled={
                        saving || uploading || !title.trim() || !excerpt.trim() || !content.trim()
                      }
                      onClick={() => void save(true)}
                      className="mt-2 w-full rounded-lg border border-slate-200 px-4 py-2.5 text-sm font-semibold text-brand-navy disabled:opacity-50"
                    >
                      Publish post
                    </button>
                  )}
                  {postId && status === 'PUBLISHED' && (
                    <button
                      type="button"
                      disabled={saving || uploading}
                      onClick={() => void changeStatus('ARCHIVED')}
                      className="mt-2 w-full rounded-lg border border-slate-200 px-4 py-2.5 text-sm font-semibold text-brand-navy disabled:opacity-50"
                    >
                      Archive post
                    </button>
                  )}
                  {postId && status === 'ARCHIVED' && (
                    <button
                      type="button"
                      disabled={saving || uploading}
                      onClick={() => void changeStatus('DRAFT')}
                      className="mt-2 w-full rounded-lg border border-slate-200 px-4 py-2.5 text-sm font-semibold text-brand-navy disabled:opacity-50"
                    >
                      Return to draft
                    </button>
                  )}
                </section>
                <section className="rounded-lg border border-slate-200 bg-white p-5">
                  <div className="flex items-center gap-2 font-semibold text-brand-navy">
                    <ImageIcon size={18} className="text-brand-blue" />
                    Featured image
                  </div>
                  <label
                    htmlFor="blog-image"
                    className="mt-5 block text-sm font-semibold text-brand-navy"
                  >
                    Image URL
                  </label>
                  <input
                    id="blog-image"
                    type="url"
                    className={`${field} mt-2`}
                    value={image}
                    onChange={(e) => setImage(e.target.value)}
                    placeholder="https://example.com/image.jpg"
                  />
                  <label
                    htmlFor="blog-image-upload"
                    className="mt-4 block text-sm font-semibold text-brand-navy"
                  >
                    Upload image
                  </label>
                  <input
                    id="blog-image-upload"
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    disabled={uploading || saving}
                    onChange={(e) => {
                      void uploadImage(e.target.files?.[0]);
                      e.target.value = '';
                    }}
                    className="mt-2 block w-full text-sm text-slate-600 file:mr-3 file:rounded-lg file:border-0 file:bg-[#edf0ff] file:px-3 file:py-2 file:font-semibold file:text-brand-blue"
                  />
                  <p className="mt-2 text-xs text-slate-500">
                    {uploading ? 'Uploading image' : 'JPEG, PNG or WebP, up to 5 MB.'}
                  </p>
                  {image && (
                    <div
                      role="img"
                      aria-label="Featured image preview"
                      className="mt-3 h-36 rounded-lg bg-slate-100 bg-cover bg-center"
                      style={{ backgroundImage: `url(${JSON.stringify(image)})` }}
                    />
                  )}
                </section>
                <section className="rounded-lg border border-slate-200 bg-white p-5">
                  <div className="flex items-center gap-2 font-semibold text-brand-navy">
                    <FilePenLine size={18} className="text-brand-blue" />
                    Category
                  </div>
                  <BossSelect
                    aria-label="Blog category"
                    value={categoryId}
                    onChange={(e) => setCategoryId(e.target.value)}
                    className={`${field} mt-4`}
                  >
                    <option value="">No category</option>
                    {categories.map((category) => (
                      <option key={category.id} value={category.id}>
                        {category.name}
                      </option>
                    ))}
                  </BossSelect>
                </section>
              </aside>
            </div>
          )}
        </fieldset>
      </div>
    </AdminShell>
  );
}
