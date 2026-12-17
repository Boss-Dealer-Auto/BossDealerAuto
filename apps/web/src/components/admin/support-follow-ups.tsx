'use client';
import Link from 'next/link';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { CalendarClock } from 'lucide-react';
import { SupportShell, SupportEmpty } from './support-shell';
import {
  CustomerPicker,
  OwnerPicker,
  SupportBadge,
  SupportFeedback,
  SupportPagination,
  SupportStats,
} from './support-controls';
import { BossSelect } from '@/components/shared/boss-select';
import {
  followStatuses,
  label,
  supportButton,
  supportInput,
  supportRequest,
  useSupportData,
  type CaseDetail,
  type Contact,
  type FollowUp,
  type Owner,
  type Page,
  type SupportCase,
} from '@/lib/support';

type FollowDetail = FollowUp & { activity: CaseDetail['activity'] };
const localDate = (value: string) => {
  const date = new Date(value);
  return new Date(date.getTime() - date.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
};

export function SupportFollowUps({ initialId = '' }: { initialId?: string }) {
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState('');
  const [due, setDue] = useState('');
  const [status, setStatus] = useState('PENDING');
  const [page, setPage] = useState(1);
  const [creating, setCreating] = useState(false);
  const [selected, setSelected] = useState(initialId);
  const state = useSupportData<Page<FollowUp>>(
    `follow-ups?page=${page}&search=${encodeURIComponent(filter)}&status=${status}&due=${due}`,
  );
  return (
    <SupportShell
      current="followups"
      title="Customer follow-ups"
      description="Schedule promised calls, outstanding answers and post-handover check-ins."
    >
      <SupportFeedback {...state} />
      <SupportStats
        items={[
          {
            label: 'Due today',
            value: state.summary?.dueToday,
            selected: due === 'TODAY',
            onSelect: () => {
              setDue('TODAY');
              setStatus('PENDING');
              setPage(1);
            },
          },
          {
            label: 'Upcoming',
            value: state.summary?.upcoming,
            selected: due === 'UPCOMING',
            onSelect: () => {
              setDue('UPCOMING');
              setStatus('PENDING');
              setPage(1);
            },
          },
          {
            label: 'Overdue',
            value: state.summary?.overdue,
            urgent: true,
            selected: due === 'OVERDUE',
            onSelect: () => {
              setDue('OVERDUE');
              setStatus('PENDING');
              setPage(1);
            },
          },
        ]}
      />
      <p className="text-xs text-slate-500">
        Due-day counters use Africa/Lagos time. Overdue means the scheduled time has passed; it may
        include tasks due earlier today.
      </p>
      {state.canManage && (
        <button
          type="button"
          onClick={() => setCreating((value) => !value)}
          className={supportButton}
        >
          {creating ? 'Close form' : 'Schedule follow-up'}
        </button>
      )}
      {creating && state.canManage && (
        <CreateFollowUp
          owners={state.owners}
          onSaved={() => {
            setCreating(false);
            setPage(1);
            state.refresh();
          }}
        />
      )}
      <section className="overflow-hidden rounded-lg border border-slate-200 bg-white">
        <form
          onSubmit={(event) => {
            event.preventDefault();
            setPage(1);
            setFilter(search);
          }}
          className="flex flex-wrap items-end gap-3 border-b border-slate-200 p-5"
        >
          <label className="w-full min-w-0 text-sm sm:w-auto sm:min-w-44 sm:flex-1">
            Search follow-ups
            <input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              maxLength={180}
              className={supportInput}
            />
          </label>
          <label className="w-full min-w-0 text-sm sm:w-auto sm:min-w-40">
            Status
            <BossSelect
              value={status}
              onChange={(event) => {
                setStatus(event.target.value);
                setDue('');
                setPage(1);
              }}
              className={supportInput}
            >
              <option value="">All statuses</option>
              {followStatuses.map((item) => (
                <option key={item} value={item}>
                  {label(item)}
                </option>
              ))}
            </BossSelect>
          </label>
          <label className="w-full min-w-0 text-sm sm:w-auto sm:min-w-40">
            Due date
            <BossSelect
              value={due}
              onChange={(event) => {
                setDue(event.target.value);
                if (event.target.value) setStatus('PENDING');
                setPage(1);
              }}
              className={supportInput}
            >
              <option value="">All dates</option>
              {['TODAY', 'OVERDUE', 'UPCOMING'].map((item) => (
                <option key={item} value={item}>
                  {label(item)}
                </option>
              ))}
            </BossSelect>
          </label>
          <button className={supportButton}>Search</button>
        </form>
        {state.loading ? (
          <p role="status" className="p-8 text-sm text-slate-500">
            Loading follow-ups...
          </p>
        ) : state.data?.items.length ? (
          <ul className="divide-y divide-slate-100 px-5">
            {state.data.items.map((entry) => (
              <li
                key={entry.id}
                className="flex flex-wrap items-center justify-between gap-4 py-4 text-sm"
              >
                <div>
                  <button
                    onClick={() => setSelected(entry.id)}
                    className="font-semibold text-brand-blue"
                  >
                    {entry.title}
                  </button>
                  <p className="mt-1 text-xs text-slate-500">
                    <Link href={`/dev/admin/support/profile?id=${entry.customerId}`}>
                      {entry.customer.fullName || entry.customer.email}
                    </Link>{' '}
                    &middot; {entry.owner?.fullName || 'Unassigned'}
                  </p>
                  <p className="mt-1 text-xs text-slate-500">
                    Due {new Date(entry.dueAt).toLocaleString()}
                    {entry.supportCase && ` · ${entry.supportCase.subject}`}
                  </p>
                </div>
                <SupportBadge
                  status={
                    entry.status === 'PENDING' &&
                    Date.parse(entry.dueAt) < Date.parse(state.summary?.generatedAt ?? '')
                      ? 'OVERDUE'
                      : entry.status
                  }
                />
              </li>
            ))}
          </ul>
        ) : (
          <div className="p-5">
            <SupportEmpty
              icon={CalendarClock}
              title={
                state.loading
                  ? 'Loading follow-ups...'
                  : state.error
                    ? 'Follow-ups unavailable'
                    : 'No matching follow-ups'
              }
              description="Scheduled calls and customer check-ins will appear here."
            />
          </div>
        )}
        {state.data && (
          <SupportPagination page={page} total={state.data.total} onChange={setPage} />
        )}
      </section>
      {selected && (
        <FollowPanel
          key={selected}
          followId={selected}
          onClose={() => setSelected('')}
          onSaved={state.refresh}
        />
      )}
    </SupportShell>
  );
}

function CreateFollowUp({ owners, onSaved }: { owners: Owner[]; onSaved: () => void }) {
  const [customer, setCustomer] = useState<Contact | null>(null);
  const [title, setTitle] = useState('');
  const [notes, setNotes] = useState('');
  const [dueAt, setDueAt] = useState('');
  const [owner, setOwner] = useState('');
  const [caseId, setCaseId] = useState('');
  const [cases, setCases] = useState<SupportCase[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  useEffect(() => {
    if (!customer) return;
    let active = true;
    void supportRequest<Page<SupportCase>>(`cases?customerId=${customer.id}&pageSize=100`)
      .then((result) => {
        if (active) setCases(result.items);
      })
      .catch((cause) => {
        if (active)
          setError(cause instanceof Error ? cause.message : 'Could not load customer cases.');
      });
    return () => {
      active = false;
    };
  }, [customer]);
  async function submit(event: FormEvent) {
    event.preventDefault();
    if (busy || !customer) return;
    setBusy(true);
    setError('');
    try {
      await supportRequest('follow-ups', {
        method: 'POST',
        body: JSON.stringify({
          customerId: customer.id,
          title,
          notes,
          dueAt: new Date(dueAt).toISOString(),
          ownerId: owner || null,
          ...(caseId ? { caseId } : {}),
        }),
      });
      onSaved();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not schedule follow-up.');
    } finally {
      setBusy(false);
    }
  }
  return (
    <form onSubmit={submit} className="space-y-4 rounded-xl border border-slate-200 bg-white p-5">
      <h2 className="text-sm font-semibold text-brand-navy">Schedule follow-up</h2>
      {error && (
        <p role="alert" className="text-sm text-red-700">
          {error}
        </p>
      )}
      <CustomerPicker
        value={customer}
        onChange={(value) => {
          setCustomer(value);
          setCases([]);
          setCaseId('');
        }}
      />
      <label className="block text-sm">
        Support case (optional)
        <BossSelect
          value={caseId}
          onChange={(event) => setCaseId(event.target.value)}
          className={supportInput}
        >
          <option value="">No linked case</option>
          {cases.map((entry) => (
            <option key={entry.id} value={entry.id}>
              {entry.subject}
            </option>
          ))}
        </BossSelect>
      </label>
      <label className="block text-sm">
        Title
        <input
          required
          maxLength={240}
          value={title}
          onChange={(event) => setTitle(event.target.value)}
          className={supportInput}
        />
      </label>
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="text-sm">
          Due date and time (your local time)
          <input
            required
            type="datetime-local"
            value={dueAt}
            onChange={(event) => setDueAt(event.target.value)}
            className={supportInput}
          />
        </label>
        <OwnerPicker value={owner} onChange={setOwner} owners={owners} />
      </div>
      <label className="block text-sm">
        Notes
        <textarea
          maxLength={5000}
          value={notes}
          onChange={(event) => setNotes(event.target.value)}
          className={`${supportInput} h-24 py-3`}
        />
      </label>
      <button disabled={busy || !customer || !dueAt} className={supportButton}>
        {busy ? 'Scheduling...' : 'Schedule follow-up'}
      </button>
    </form>
  );
}
function FollowPanel({
  followId,
  onClose,
  onSaved,
}: {
  followId: string;
  onClose: () => void;
  onSaved: () => void;
}) {
  const panelRef = useRef<HTMLElement>(null);
  useEffect(() => {
    panelRef.current?.scrollIntoView({ block: 'start' });
    panelRef.current?.focus({ preventScroll: true });
  }, []);
  const state = useSupportData<FollowDetail>(`follow-ups/${followId}`);
  return (
    <section
      ref={panelRef}
      tabIndex={-1}
      aria-label="Selected follow-up"
      className="scroll-mt-20 space-y-4 rounded-lg border border-slate-200 bg-white p-6"
    >
      <div className="flex justify-between">
        <h2 className="text-sm font-semibold text-brand-navy">Follow-up details</h2>
        <button type="button" onClick={onClose} className="text-sm font-semibold text-brand-blue">
          Close details
        </button>
      </div>
      {state.loading && <p className="text-sm text-slate-500">Loading follow-up...</p>}
      {state.error && (
        <p role="alert" className="text-sm text-red-700">
          {state.error}{' '}
          <button onClick={state.refresh} className="underline">
            Reload
          </button>
        </p>
      )}
      {state.data && (
        <>
          <h3 className="font-bold">{state.data.title}</h3>
          <p className="whitespace-pre-wrap text-sm text-slate-600">{state.data.notes}</p>
          <p className="text-xs text-slate-500">
            {state.data.customer.fullName || state.data.customer.email} &middot;{' '}
            {label(state.data.status)}
          </p>
          {state.canManage && (
            <FollowEditor
              key={state.data.updatedAt}
              entry={state.data}
              owners={state.owners}
              onSaved={() => {
                state.refresh();
                onSaved();
              }}
            />
          )}
          <h3 className="border-t pt-4 font-semibold">Internal history</h3>
          <ul className="divide-y divide-slate-100">
            {state.data.activity.map((item) => (
              <li key={item.id} className="py-3 text-sm">
                <p className="whitespace-pre-wrap">{item.newValues?.note || label(item.action)}</p>
                <p className="mt-1 text-xs text-slate-500">
                  {item.actor?.fullName || 'Staff'} &middot;{' '}
                  {new Date(item.createdAt).toLocaleString()}
                  {item.newValues?.status && ` · ${label(item.newValues.status)}`}
                </p>
              </li>
            ))}
          </ul>
        </>
      )}
    </section>
  );
}
function FollowEditor({
  entry,
  owners,
  onSaved,
}: {
  entry: FollowUp;
  owners: Owner[];
  onSaved: () => void;
}) {
  const [status, setStatus] = useState(entry.status);
  const [dueAt, setDueAt] = useState(localDate(entry.dueAt));
  const [owner, setOwner] = useState(entry.ownerId || '');
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  async function submit(event: FormEvent) {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    setError('');
    try {
      await supportRequest(`follow-ups/${entry.id}`, {
        method: 'PATCH',
        body: JSON.stringify({
          expectedUpdatedAt: entry.updatedAt,
          status,
          dueAt: new Date(dueAt).toISOString(),
          ownerId: owner || null,
          note,
        }),
      });
      onSaved();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not update follow-up.');
    } finally {
      setBusy(false);
    }
  }
  return (
    <form onSubmit={submit} className="space-y-4 rounded-lg bg-slate-50 p-4">
      {error && (
        <p role="alert" className="text-sm text-red-700">
          {error}
        </p>
      )}
      <div className="grid gap-4 sm:grid-cols-3">
        <label className="text-sm">
          Status
          <BossSelect
            value={status}
            onChange={(event) => setStatus(event.target.value)}
            className={supportInput}
          >
            {followStatuses.map((item) => (
              <option key={item} value={item}>
                {label(item)}
              </option>
            ))}
          </BossSelect>
        </label>
        <label className="text-sm">
          Due date (local time)
          <input
            required
            type="datetime-local"
            value={dueAt}
            onChange={(event) => setDueAt(event.target.value)}
            className={supportInput}
          />
        </label>
        <OwnerPicker value={owner} onChange={setOwner} owners={owners} />
      </div>
      <label className="block text-sm">
        Completion or update note
        <textarea
          required
          maxLength={5000}
          value={note}
          onChange={(event) => setNote(event.target.value)}
          className={`${supportInput} h-24 py-3`}
        />
      </label>
      <button disabled={busy || !note.trim()} className={supportButton}>
        {busy ? 'Saving...' : 'Save follow-up'}
      </button>
    </form>
  );
}
