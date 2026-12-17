'use client';
import { useEffect, useState, type FormEvent } from 'react';
import { adminRequest, type StaffAccount } from '@/lib/admin-foundation';
import { BossSelect } from '@/components/shared/boss-select';
type Owner = { id: string; fullName: string };
export type FollowUp = {
  id: string;
  leadId: string;
  title: string;
  dueAt: string;
  status: string;
  updatedAt: string;
  ownerId: string;
  owner: Owner;
};
const input =
  'mt-2 w-full min-w-0 rounded-md border border-slate-200 bg-white p-2.5 text-sm focus:outline-brand-blue';
const button =
  'rounded-md bg-brand-navy px-3 py-2.5 text-sm font-semibold text-white disabled:opacity-50';
export const workDate = (value: string) =>
  new Date(value).toLocaleString('en-GB', {
    timeZone: 'Africa/Lagos',
    dateStyle: 'medium',
    timeStyle: 'short',
  });
const localDate = (value: string) =>
  new Date(new Date(value).getTime() + 3600000).toISOString().slice(0, 16);
const isoDate = (value: string) => new Date(value + ':00+01:00').toISOString();
const request = <T,>(path: string, options?: RequestInit) =>
  adminRequest<T>('admin/work/' + path, options);
export function LeadWork({
  kind = 'leads',
  id,
  ownerId,
  owner,
  updatedAt,
  onSaved,
  closed = false,
}: {
  kind?: 'leads' | 'sell-requests';
  id: string;
  ownerId: string | null;
  owner?: Owner | null;
  updatedAt: string;
  onSaved: () => Promise<void>;
  closed?: boolean;
}) {
  const [owners, setOwners] = useState<Owner[]>([]),
    [canManage, setCanManage] = useState(false),
    [selected, setSelected] = useState(ownerId ?? ''),
    [note, setNote] = useState(''),
    [error, setError] = useState(''),
    [busy, setBusy] = useState(false),
    [ready, setReady] = useState(false),
    [revision, setRevision] = useState(0),
    [tasks, setTasks] = useState<FollowUp[]>([]),
    [title, setTitle] = useState(''),
    [dueAt, setDueAt] = useState(''),
    [taskOwner, setTaskOwner] = useState(ownerId ?? '');
  useEffect(() => {
    let active = true;
    Promise.all([
      request<Owner[]>(kind + '/owners'),
      adminRequest<StaffAccount>('auth/me'),
      kind === 'leads' ? request<FollowUp[]>('leads/' + id + '/follow-ups') : Promise.resolve([]),
    ])
      .then(([people, account, entries]) => {
        if (active) {
          setOwners(people);
          setCanManage(
            account.permissions.includes(
              kind === 'leads' ? 'leads.manage' : 'sell_requests.manage',
            ),
          );
          setTasks(entries);
          setReady(true);
          setError('');
        }
      })
      .catch((cause) => {
        if (active) {
          setError(cause instanceof Error ? cause.message : 'Could not load work.');
          setReady(false);
        }
      });
    return () => {
      active = false;
    };
  }, [kind, id, revision]);
  async function assign(e: FormEvent) {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    setError('');
    try {
      await request(kind + '/' + id + '/owner', {
        method: 'PATCH',
        body: JSON.stringify({ ownerId: selected || null, expectedUpdatedAt: updatedAt, note }),
      });
      await onSaved();
      setNote('');
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not assign.');
    } finally {
      setBusy(false);
    }
  }
  async function schedule(e: FormEvent) {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    setError('');
    try {
      await request('leads/' + id + '/follow-ups', {
        method: 'POST',
        body: JSON.stringify({ ownerId: taskOwner, title, dueAt: isoDate(dueAt) }),
      });
      setTitle('');
      setDueAt('');
      setRevision((value) => value + 1);
      await onSaved();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not schedule.');
    } finally {
      setBusy(false);
    }
  }
  return (
    <section className="space-y-5 rounded-lg border border-slate-200 bg-white p-5">
      <div>
        <h2 className="text-sm font-semibold text-brand-navy">Assigned owner</h2>
        <p className="mt-2 text-sm text-slate-500">{owner?.fullName || 'Unassigned'}</p>
      </div>
      {error && (
        <div role="alert" className="text-sm text-red-700">
          {error}{' '}
          <button
            type="button"
            className="underline"
            onClick={() => {
              setRevision((v) => v + 1);
              void onSaved();
            }}
          >
            Reload
          </button>
        </div>
      )}
      {!ready && !error && <p className="text-sm text-slate-500">Loading assignments...</p>}
      {ready && canManage && (
        <form onSubmit={assign} className="space-y-3">
          <label className="block text-xs text-slate-600">
            Owner
            <BossSelect
              className="mt-2"
              value={selected}
              disabled={busy}
              onChange={(e) => setSelected(e.target.value)}
            >
              <option value="">Unassigned</option>
              {ownerId && !owners.some((o) => o.id === ownerId) && (
                <option value={ownerId}>{owner?.fullName || 'Current owner (inactive)'}</option>
              )}
              {owners.map((o) => (
                <option key={o.id} value={o.id}>
                  {o.fullName}
                </option>
              ))}
            </BossSelect>
          </label>
          <label className="block text-xs text-slate-600">
            Handover note
            <input
              className={input}
              required
              maxLength={2000}
              value={note}
              onChange={(e) => setNote(e.target.value)}
            />
          </label>
          <button
            className={button}
            disabled={busy || selected === (ownerId ?? '') || !note.trim()}
          >
            {busy ? 'Saving...' : 'Save owner'}
          </button>
        </form>
      )}
      {kind === 'leads' && (
        <div className="space-y-4 border-t border-slate-100 pt-5">
          <h2 className="text-sm font-semibold text-brand-navy">Scheduled follow-ups</h2>
          <p className="text-xs text-slate-500">All dates and times are in Lagos (UTC+1).</p>
          {ready && tasks.length === 0 && (
            <p className="text-sm text-slate-500">No follow-ups scheduled.</p>
          )}
          {tasks.map((task) => (
            <Task
              key={task.id + task.updatedAt}
              task={task}
              owners={owners}
              canManage={canManage}
              onSaved={async () => {
                setRevision((v) => v + 1);
                await onSaved();
              }}
            />
          ))}
          {ready && canManage && !closed && (
            <form onSubmit={schedule} className="space-y-3 border-t border-slate-100 pt-4">
              <label className="block text-xs text-slate-600">
                Next action
                <input
                  required
                  maxLength={240}
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  className={input}
                  placeholder="Call to confirm inspection"
                />
              </label>
              <label className="block text-xs text-slate-600">
                Due date and time (Lagos)
                <input
                  type="datetime-local"
                  required
                  className={input}
                  value={dueAt}
                  onChange={(e) => setDueAt(e.target.value)}
                />
              </label>
              <label className="block text-xs text-slate-600">
                Responsible staff
                <BossSelect
                  required
                  className="mt-2"
                  value={taskOwner}
                  onChange={(e) => setTaskOwner(e.target.value)}
                >
                  <option value="">Choose staff</option>
                  {owners.map((o) => (
                    <option key={o.id} value={o.id}>
                      {o.fullName}
                    </option>
                  ))}
                </BossSelect>
              </label>
              <button disabled={busy || !title.trim() || !dueAt || !taskOwner} className={button}>
                {busy ? 'Saving...' : 'Schedule follow-up'}
              </button>
            </form>
          )}
        </div>
      )}
    </section>
  );
}
function Task({
  task,
  owners,
  canManage,
  onSaved,
}: {
  task: FollowUp;
  owners: Owner[];
  canManage: boolean;
  onSaved: () => Promise<void>;
}) {
  const [editing, setEditing] = useState(false),
    [dueAt, setDueAt] = useState(localDate(task.dueAt)),
    [ownerId, setOwnerId] = useState(task.ownerId),
    [note, setNote] = useState(''),
    [busy, setBusy] = useState(false),
    [error, setError] = useState('');
  async function save(status?: string) {
    if (busy || !note.trim()) return;
    setBusy(true);
    setError('');
    try {
      await request('follow-ups/' + task.id, {
        method: 'PATCH',
        body: JSON.stringify({
          expectedUpdatedAt: task.updatedAt,
          note,
          ...(status
            ? { status }
            : {
                ...(dueAt !== localDate(task.dueAt) ? { dueAt: isoDate(dueAt) } : {}),
                ...(ownerId !== task.ownerId ? { ownerId } : {}),
              }),
        }),
      });
      await onSaved();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not update follow-up.');
    } finally {
      setBusy(false);
    }
  }
  return (
    <article className="space-y-2 rounded-md border border-slate-200 p-3">
      <p className="break-words text-sm font-semibold text-brand-navy">{task.title}</p>
      <p className="text-xs text-slate-500">
        {workDate(task.dueAt)} · {task.owner.fullName}
      </p>
      <p className="text-xs font-medium text-slate-600">{task.status.toLowerCase()}</p>
      {canManage && task.status === 'PENDING' && (
        <button
          type="button"
          onClick={() => setEditing(!editing)}
          className="text-xs font-semibold text-brand-blue"
        >
          {editing ? 'Close' : 'Manage follow-up'}
        </button>
      )}
      {editing && (
        <div className="space-y-3">
          <label className="block text-xs">
            Reschedule (Lagos)
            <input
              type="datetime-local"
              required
              value={dueAt}
              onChange={(e) => setDueAt(e.target.value)}
              className={input}
            />
          </label>
          <label className="block text-xs">
            Responsible staff
            <BossSelect
              value={ownerId}
              onChange={(e) => setOwnerId(e.target.value)}
              className="mt-2"
            >
              {!owners.some((o) => o.id === task.ownerId) && (
                <option value={task.ownerId}>{task.owner.fullName}</option>
              )}
              {owners.map((o) => (
                <option key={o.id} value={o.id}>
                  {o.fullName}
                </option>
              ))}
            </BossSelect>
          </label>
          <label className="block text-xs">
            Outcome or reason
            <textarea
              required
              maxLength={2000}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              className={input}
            />
          </label>
          <div className="flex flex-wrap gap-2">
            {[
              ['Save changes', undefined],
              ['Complete', 'COMPLETED'],
              ['Cancel follow-up', 'CANCELLED'],
            ].map(([label, status]) => (
              <button
                key={label}
                type="button"
                disabled={
                  busy ||
                  !note.trim() ||
                  (!status &&
                    (!dueAt || (dueAt === localDate(task.dueAt) && ownerId === task.ownerId)))
                }
                onClick={() => void save(status)}
                className={button}
              >
                {label}
              </button>
            ))}
          </div>
        </div>
      )}
      {error && (
        <p role="alert" className="text-xs text-red-700">
          {error}
        </p>
      )}
    </article>
  );
}
