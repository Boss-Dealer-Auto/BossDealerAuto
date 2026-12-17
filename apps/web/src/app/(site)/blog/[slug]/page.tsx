'use client';

import { useEffect, useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { ArrowLeft, ArrowRight, BookOpen } from 'lucide-react';
import { blogDate, type BlogPost } from '@/components/blog/public-blog';
import { publicRequest } from '@/lib/public-site';

type Article = BlogPost & { content: string | null };
export default function ArticlePage() {
  const { slug } = useParams<{ slug: string }>();
  const [article, setArticle] = useState<Article | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [revision, setRevision] = useState(0);
  useEffect(() => { let active = true; const timer = window.setTimeout(() => { setLoading(true); setError(''); setArticle(null); void publicRequest<Article>(`blog/posts/${encodeURIComponent(slug)}`).then(data => { if (active) setArticle(data); }).catch(cause => { if (active) setError(cause instanceof Error ? cause.message : 'Could not load this article.'); }).finally(() => { if (active) setLoading(false); }); }, 0); return () => { active = false; window.clearTimeout(timer); }; }, [slug, revision]);
  if (loading) return <div role="status" className="mx-auto min-h-[50vh] max-w-[900px] px-4 py-20 text-sm text-site-muted">Loading article…</div>;
  if (error || !article) return <div className="mx-auto min-h-[50vh] max-w-[900px] px-4 py-20 text-center"><BookOpen size={38} className="mx-auto text-brand-blue"/><h1 className="mt-4 text-2xl font-bold text-brand-navy">Article unavailable</h1><p className="mt-3 text-sm text-site-muted">{error || 'This article is no longer published.'}</p><div className="mt-6 flex justify-center gap-3"><Link href="/blog" className="inline-flex min-h-11 items-center rounded-xl bg-brand-blue px-5 text-sm font-semibold text-white">Explore articles</Link><button type="button" onClick={() => { setLoading(true); setError(''); setRevision(value => value + 1); }} className="rounded-xl border border-site-line px-5 text-sm font-semibold">Retry</button></div></div>;
  const paragraphs = (article.content || '').split(/\n\s*\n/).map(value => value.trim()).filter(Boolean);
  return <div className="bg-[#f7f9fc] pb-16 text-brand-navy"><div className="mx-auto max-w-[1320px] px-4 pt-7 sm:px-5 lg:px-6"><nav aria-label="Breadcrumb" className="text-xs text-site-muted"><Link href="/" className="hover:text-brand-blue">Home</Link><span className="mx-2">/</span><Link href="/blog" className="hover:text-brand-blue">Blog</Link><span className="mx-2">/</span><span className="text-brand-navy">{article.category?.name || 'Article'}</span></nav><div className="mx-auto max-w-[820px] pt-10"><p className="text-xs font-bold uppercase tracking-[.15em] text-brand-blue">{article.category?.name || 'Boss Dealer Journal'}</p><h1 className="mt-3 text-3xl font-extrabold leading-tight sm:text-5xl">{article.title}</h1>{article.excerpt && <p className="mt-5 text-lg leading-8 text-site-muted">{article.excerpt}</p>}<div className="mt-6 flex flex-wrap items-center gap-3 border-b border-site-line pb-6 text-sm text-site-muted"><span>{blogDate(article.publishedAt)}</span>{article.author?.fullName && <><span aria-hidden="true">·</span><span>By {article.author.fullName}</span></>}</div>{article.featuredImageUrl && <div className="relative mt-7 aspect-[16/9] overflow-hidden rounded-2xl bg-slate-100"><Image src={article.featuredImageUrl} alt="" fill unoptimized priority sizes="(max-width: 900px) 100vw, 820px" className="object-cover"/></div>}<article className="mt-9 rounded-2xl border border-site-line bg-white px-5 py-8 text-base leading-8 text-site-ink sm:px-10 sm:py-10">{paragraphs.map((paragraph, index) => <p key={index} className="mb-6 whitespace-pre-line last:mb-0">{paragraph}</p>)}</article><div className="mt-8 flex flex-wrap items-center justify-between gap-3"><Link href="/blog" className="inline-flex min-h-11 items-center gap-2 text-sm font-bold text-brand-blue"><ArrowLeft size={16}/> Back to the journal</Link><Link href="/vehicles" className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-brand-blue px-5 text-sm font-bold text-white">Browse cars <ArrowRight size={16}/></Link></div></div></div></div>;
}
