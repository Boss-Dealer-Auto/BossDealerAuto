'use client';

import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { ArrowLeft, ArrowUpRight, CarFront, Mail, Phone, MessageSquareText } from 'lucide-react';
import { AdminShell, type AdminRole } from '@/components/layout/admin-shell';
import { LeadWork } from '@/components/admin/lead-work';
import { BossSelect } from '@/components/shared/boss-select';
import { LeadStatusBadge, leadStageLabels } from '@/components/admin/lead-status-badge';
import { leadsRequest, type LeadDetail, type LeadStatus } from '@/lib/leads';

const stages = Object.keys(leadStageLabels) as LeadStatus[];
const primary =
  'inline-flex min-h-10 items-center justify-center gap-2 rounded-md bg-brand-navy px-4 text-sm font-semibold text-white hover:bg-brand-blue focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-blue disabled:cursor-not-allowed disabled:opacity-50';
const secondary =
  'inline-flex min-h-10 items-center justify-center gap-2 rounded-md border border-slate-200 bg-white px-3 text-sm font-medium text-slate-600 hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-brand-blue';
function field(value: unknown, key: string) {
  if (!value || typeof value !== 'object' || !(key in value)) return '';
  const result = (value as Record<string, unknown>)[key];
  return typeof result === 'string' ? result : '';
}
function stageLabel(value: unknown) {
  const status = field(value, 'status');
  return stages.includes(status as LeadStatus)
    ? leadStageLabels[status as LeadStatus]
    : 'Unknown stage';
}
function date(value: string) {
  return new Date(value).toLocaleString('en-GB', {
    timeZone: 'Africa/Lagos',
    dateStyle: 'medium',
    timeStyle: 'short',
  });
}

export default function LeadDetailContent({ id, role }: { id: string; role: AdminRole }) {
  const [lead, setLead] = useState<LeadDetail | null>(null);
  const [stage, setStage] = useState<LeadStatus>('NEW');
  const [note, setNote] = useState('');
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);
  const requestId = useRef(0);
  const saving = useRef(false);
  const load = useCallback(async () => {
    const current = ++requestId.current;
    setLoading(true);
    setError('');
    try {
      const record = await leadsRequest<LeadDetail>(`/${encodeURIComponent(id)}`);
      if (current !== requestId.current) return;
      setLead(record);
      setStage(record.status);
    } catch (cause) {
      if (current !== requestId.current) return;
      setError(cause instanceof Error ? cause.message : 'Could not load lead.');
    } finally {
      if (current === requestId.current) setLoading(false);
    }
  }, [id]);
  useEffect(() => {
    const timer = setTimeout(() => {
      void load();
    }, 0);
    return () => {
      clearTimeout(timer);
      requestId.current += 1;
    };
  }, [load]);
  async function saveStage() {
    if (!lead || stage === lead.status || saving.current) return;
    saving.current = true;
    setBusy(true);
    setError('');
    setMessage('');
    try {
      await leadsRequest(`/${encodeURIComponent(id)}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status: stage }),
      });
      await load();
      setMessage('Lead stage updated.');
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not update stage.');
    } finally {
      saving.current = false;
      setBusy(false);
    }
  }
  async function addNote(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!note.trim() || saving.current) return;
    saving.current = true;
    setBusy(true);
    setError('');
    setMessage('');
    try {
      await leadsRequest(`/${encodeURIComponent(id)}/notes`, {
        method: 'POST',
        body: JSON.stringify({ note: note.trim() }),
      });
      setNote('');
      await load();
      setMessage('Follow-up note added.');
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not add note.');
    } finally {
      saving.current = false;
      setBusy(false);
    }
  }
  const activity = [...(lead?.activity ?? [])].sort((a, b) =>
    b.createdAt.localeCompare(a.createdAt),
  );
  return (
    <AdminShell active="Leads" role={role}>
      <div className="space-y-5">
        <Link
          href={`/dev/admin/leads?role=${role}`}
          className="inline-flex items-center gap-2 text-xs font-medium text-brand-blue hover:underline"
        >
          <ArrowLeft size={15} />
          Back to enquiries
        </Link>
        <header className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="flex flex-wrap items-center gap-3">
              <h1 className="text-2xl font-semibold tracking-tight text-brand-navy">
                {lead?.fullName ?? 'Buyer enquiry'}
              </h1>
              {lead && <LeadStatusBadge status={lead.status} />}
            </div>
            <p className="mt-1 text-sm text-slate-500">
              {lead
                ? `Received ${date(lead.createdAt)} (Lagos)`
                : 'Customer details and conversation history'}
            </p>
          </div>
          {lead && (
            <div className="flex flex-wrap gap-2">
              <a href={`tel:${lead.phone}`} className={primary}>
                <Phone size={15} />
                Call customer
              </a>
              {lead.email && (
                <a href={`mailto:${lead.email}`} className={secondary}>
                  <Mail size={15} />
                  Email
                </a>
              )}
            </div>
          )}
        </header>
        {error && (
          <div
            role="alert"
            className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
          >
            <span>{error}</span>
            <button
              type="button"
              disabled={busy}
              onClick={() => void load()}
              className="font-semibold underline disabled:opacity-50"
            >
              Retry
            </button>
          </div>
        )}
        {message && (
          <p
            role="status"
            className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-700"
          >
            {message}
          </p>
        )}
        {!lead ? (
          <div
            role="status"
            className="rounded-lg border border-slate-200 bg-white p-8 text-sm text-slate-500"
          >
            {loading
              ? 'Loading enquiry…'
              : 'Enquiry details are unavailable. Retry loading to continue.'}
          </div>
        ) : (
          <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1.6fr)_minmax(280px,1fr)]">
            <div className="min-w-0 space-y-5">
              <section className="rounded-lg border border-slate-200 bg-white">
                <div className="border-b border-slate-100 px-5 py-4">
                  <h2 className="text-sm font-semibold text-brand-navy">Customer enquiry</h2>
                </div>
                <div className="p-5">
                  <dl className="grid gap-5 text-sm sm:grid-cols-2">
                    <div>
                      <dt className="text-xs text-slate-400">Phone</dt>
                      <dd className="mt-1">
                        <a
                          href={`tel:${lead.phone}`}
                          className="font-medium text-brand-blue hover:underline"
                        >
                          {lead.phone}
                        </a>
                      </dd>
                    </div>
                    <div className="min-w-0">
                      <dt className="text-xs text-slate-400">Email</dt>
                      <dd className="mt-1 break-words">
                        {lead.email ? (
                          <a
                            href={`mailto:${lead.email}`}
                            className="text-brand-blue hover:underline"
                          >
                            {lead.email}
                          </a>
                        ) : (
                          <span className="text-slate-500">Not provided</span>
                        )}
                      </dd>
                    </div>
                  </dl>
                  <div className="mt-5 border-t border-slate-100 pt-5">
                    <h3 className="text-xs font-medium text-slate-400">Original message</h3>
                    <p className="mt-3 whitespace-pre-wrap break-words text-sm leading-7 text-slate-700">
                      {lead.message || 'No message included with this enquiry.'}
                    </p>
                  </div>
                </div>
              </section>
              <section className="rounded-lg border border-slate-200 bg-white">
                <div className="flex items-center justify-between gap-3 border-b border-slate-100 px-5 py-4">
                  <h2 className="text-sm font-semibold text-brand-navy">Notes & activity</h2>
                  <span className="text-xs text-slate-400">Most recent first</span>
                </div>
                <div className="p-5">
                  <form onSubmit={addNote}>
                    <label htmlFor="follow-up-note" className="text-xs font-medium text-slate-600">
                      Add a follow-up note
                    </label>
                    <textarea
                      id="follow-up-note"
                      required
                      maxLength={5000}
                      disabled={busy || loading}
                      value={note}
                      onChange={(event) => setNote(event.target.value)}
                      rows={3}
                      placeholder="Record the conversation, customer preferences or agreed next steps…"
                      className="mt-2 w-full resize-y rounded-md border border-slate-200 p-3 text-sm leading-6 outline-none focus:border-brand-blue focus:ring-2 focus:ring-brand-blue/15 disabled:opacity-50"
                    />
                    <div className="mt-2 flex flex-wrap items-center justify-between gap-3">
                      <span className="text-xs text-slate-400">Internal notes for your team</span>
                      <button
                        type="submit"
                        disabled={busy || loading || !note.trim()}
                        className={primary}
                      >
                        {busy ? 'Saving…' : 'Save note'}
                      </button>
                    </div>
                  </form>
                  <ol className="mt-6 divide-y divide-slate-100 border-t border-slate-100">
                    {activity.map((item) => (
                      <li key={item.id} className="flex gap-3 py-4">
                        <span
                          aria-hidden="true"
                          className="mt-0.5 flex size-7 shrink-0 items-center justify-center rounded-full bg-slate-100 text-slate-400"
                        >
                          <MessageSquareText size={13} />
                        </span>
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <h3 className="text-xs font-semibold text-brand-navy">
                              {item.action === 'lead.note'
                                ? 'Follow-up note'
                                : item.action === 'lead.status'
                                  ? 'Stage changed'
                                  : item.action === 'work.assignment'
                                    ? 'Owner changed'
                                    : item.action === 'lead.followup.scheduled'
                                      ? 'Follow-up scheduled'
                                      : item.action === 'lead.followup.updated'
                                        ? 'Follow-up updated'
                                        : 'Activity recorded'}
                            </h3>
                            <time dateTime={item.createdAt} className="text-[11px] text-slate-400">
                              {date(item.createdAt)}
                            </time>
                          </div>
                          <p className="mt-2 whitespace-pre-wrap break-words text-sm leading-6 text-slate-600">
                            {item.action === 'lead.status'
                              ? `${stageLabel(item.oldValues)} → ${stageLabel(item.newValues)}`
                              : field(item.newValues, 'note') || 'Activity recorded'}
                          </p>
                        </div>
                      </li>
                    ))}
                    {!activity.length && (
                      <li className="py-6 text-center text-sm text-slate-400">
                        No team activity yet. Add a note after contacting the customer.
                      </li>
                    )}
                  </ol>
                </div>
              </section>
            </div>
            <aside className="min-w-0 space-y-5">
              <LeadWork
                key={lead.id + lead.updatedAt}
                id={lead.id}
                ownerId={lead.ownerId}
                owner={lead.owner}
                updatedAt={lead.updatedAt}
                onSaved={load}
                closed={['WON', 'LOST'].includes(lead.status)}
              />
              <section className="rounded-lg border border-slate-200 bg-white p-5">
                <h2 className="text-sm font-semibold text-brand-navy">Sales progress</h2>
                <p className="mt-2 text-xs leading-5 text-slate-500">
                  Update the stage as the conversation progresses.
                </p>
                <label
                  htmlFor="lead-stage"
                  className="mt-5 block text-xs font-medium text-slate-500"
                >
                  Lead stage
                </label>
                <BossSelect
                  id="lead-stage"
                  disabled={busy || loading}
                  value={stage}
                  onChange={(event) => setStage(event.target.value as LeadStatus)}
                  className="mt-2 w-full"
                >
                  {stages.map((value) => (
                    <option key={value} value={value}>
                      {leadStageLabels[value]}
                    </option>
                  ))}
                </BossSelect>
                <button
                  type="button"
                  disabled={busy || loading || stage === lead.status}
                  onClick={() => void saveStage()}
                  className={`${primary} mt-3 w-full`}
                >
                  {busy ? 'Saving…' : 'Update stage'}
                </button>
              </section>
              <section className="overflow-hidden rounded-lg border border-slate-200 bg-white">
                <h2 className="px-5 py-4 text-sm font-semibold text-brand-navy">
                  Vehicle of interest
                </h2>
                {lead.vehicle ? (
                  <>
                    <div className="relative flex aspect-video items-center justify-center bg-slate-100">
                      {lead.vehicle.images[0] ? (
                        <Image
                          src={lead.vehicle.images[0].url}
                          alt={`${lead.vehicle.year} ${lead.vehicle.make} ${lead.vehicle.model}`}
                          fill
                          unoptimized
                          sizes="(max-width: 1280px) 100vw, 400px"
                          className="object-contain"
                        />
                      ) : (
                        <CarFront size={30} className="text-slate-300" />
                      )}
                    </div>
                    <div className="p-5">
                      <Link
                        href={`/dev/admin/vehicles/${lead.vehicle.id}`}
                        className="inline-flex items-center gap-2 text-sm font-semibold text-brand-navy hover:text-brand-blue hover:underline"
                      >
                        {lead.vehicle.year} {lead.vehicle.make} {lead.vehicle.model}
                        <ArrowUpRight size={14} />
                      </Link>
                      <p className="mt-2 text-xs capitalize text-slate-500">
                        Stock status: {lead.vehicle.status.toLowerCase()}
                      </p>
                    </div>
                  </>
                ) : (
                  <p className="px-5 pb-5 text-sm text-slate-500">
                    The linked vehicle is unavailable.
                  </p>
                )}
              </section>
              <section className="rounded-lg border border-slate-200 bg-white p-5">
                <h2 className="text-sm font-semibold text-brand-navy">Enquiry record</h2>
                <dl className="mt-4 space-y-4 text-xs">
                  <div>
                    <dt className="text-slate-400">Received (Lagos)</dt>
                    <dd className="mt-1 text-slate-600">{date(lead.createdAt)}</dd>
                  </div>
                  <div>
                    <dt className="text-slate-400">Latest recorded activity (Lagos)</dt>
                    <dd className="mt-1 text-slate-600">
                      {activity[0] ? date(activity[0].createdAt) : 'No team activity yet'}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-slate-400">Enquiry ID</dt>
                    <dd className="mt-1 break-all text-slate-500">{lead.id}</dd>
                  </div>
                </dl>
              </section>
            </aside>
          </div>
        )}
      </div>
    </AdminShell>
  );
}
