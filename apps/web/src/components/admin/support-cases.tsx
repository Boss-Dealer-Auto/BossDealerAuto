'use client';
import Link from 'next/link';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { MessageSquare } from 'lucide-react';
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
  categoryLabels,
  caseStatuses,
  label,
  priorities,
  supportButton,
  supportInput,
  supportRequest,
  useSupportData,
  type CaseDetail,
  type Contact,
  type Owner,
  type Page,
  type SupportCase,
} from '@/lib/support';

export function SupportCases({
  afterSales = false,
  initialId = '',
}: {
  afterSales?: boolean;
  initialId?: string;
}) {
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState('');
  const [status, setStatus] = useState('');
  const [page, setPage] = useState(1);
  const [creating, setCreating] = useState(false);
  const [selected, setSelected] = useState(initialId);
  const state = useSupportData<Page<SupportCase>>(
    `cases?page=${page}&search=${encodeURIComponent(filter)}&status=${status}${afterSales ? '&category=AFTER_SALES' : ''}`,
  );
  const totals = afterSales
    ? ['SERVICE', 'WARRANTY', 'HANDOVER'].map((category) => ({
        label: categoryLabels[category]!,
        value: state.summary?.afterSales[category],
      }))
    : [
        { label: 'Open cases', value: state.summary?.openCases },
        { label: 'Waiting for customer', value: state.summary?.waitingCustomer },
        { label: 'Resolved or closed', value: state.summary?.resolvedCases },
      ];
  return (
    <SupportShell
      current={afterSales ? 'aftersales' : 'cases'}
      title={afterSales ? 'After-sales support' : 'Support cases'}
      description={
        afterSales
          ? 'Service, coverage and post-handover support linked to completed customer purchases.'
          : 'Review customer issues from first contact through resolution.'
      }
    >
      <SupportFeedback {...state} />
      <SupportStats items={totals} />
      {state.canManage && (
        <button
          type="button"
          onClick={() => setCreating((value) => !value)}
          className={supportButton}
        >
          {creating ? 'Close form' : afterSales ? 'Create after-sales case' : 'Open support case'}
        </button>
      )}
      {creating && state.canManage && (
        <CreateCase
          afterSales={afterSales}
          owners={state.owners}
          onSaved={(entry) => {
            setCreating(false);
            setSelected(entry.id);
            state.refresh();
          }}
        />
      )}
      <section className="overflow-hidden rounded-lg border border-slate-200 bg-white">
        <div className="border-b border-slate-200 p-5">
          <h2 className="text-sm font-semibold text-brand-navy">
            {afterSales ? 'After-sales activity' : 'Case queue'}
          </h2>
          <form
            onSubmit={(event) => {
              event.preventDefault();
              setPage(1);
              setFilter(search);
            }}
            className="mt-4 flex flex-wrap items-end gap-3"
          >
            <label className="w-full min-w-0 text-sm sm:w-auto sm:min-w-48 sm:flex-1">
              Search
              <input
                value={search}
                maxLength={180}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Subject, customer name or email"
                className={supportInput}
              />
            </label>
            <label className="w-full min-w-0 text-sm sm:w-auto sm:min-w-44">
              Status
              <BossSelect
                value={status}
                onChange={(event) => {
                  setStatus(event.target.value);
                  setPage(1);
                }}
                className={supportInput}
              >
                <option value="">All statuses</option>
                {caseStatuses.map((item) => (
                  <option key={item} value={item}>
                    {label(item)}
                  </option>
                ))}
              </BossSelect>
            </label>
            <button className={supportButton}>Search</button>
          </form>
        </div>
        {state.loading ? (
          <p role="status" className="p-8 text-sm text-slate-500">
            Loading cases...
          </p>
        ) : state.data?.items.length ? (
          <>
            <div
              aria-hidden="true"
              className="hidden grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)_90px_110px_130px] gap-4 border-b border-slate-100 bg-slate-50 px-5 py-3 text-xs text-slate-500 xl:grid"
            >
              <span>Case</span>
              <span>Customer</span>
              <span>Priority</span>
              <span>Owner</span>
              <span>Status</span>
            </div>
            <ul className="divide-y divide-slate-100">
              {state.data.items.map((entry) => (
                <li
                  key={entry.id}
                  className={`grid grid-cols-2 gap-4 p-5 text-sm hover:bg-slate-50/60 xl:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)_90px_110px_130px] xl:items-center ${selected === entry.id ? 'bg-blue-50/50' : ''}`}
                >
                  <div className="col-span-2 min-w-0 xl:col-span-1">
                    <button
                      type="button"
                      onClick={() => setSelected(entry.id)}
                      aria-expanded={selected === entry.id}
                      aria-controls={selected === entry.id ? 'support-case-detail' : undefined}
                      className="min-h-9 break-words text-left font-semibold text-brand-navy hover:text-brand-blue hover:underline"
                    >
                      {entry.subject}
                    </button>
                    <p className="mt-1 text-xs text-slate-400">{categoryLabels[entry.category]}</p>
                  </div>
                  <div className="min-w-0">
                    <span className="mb-1 block text-[10px] text-slate-400 xl:hidden">
                      Customer
                    </span>
                    <Link
                      href={`/dev/admin/support/profile?id=${entry.customerId}`}
                      className="break-words text-xs text-brand-blue hover:underline"
                    >
                      {entry.customer.fullName || entry.customer.email}
                    </Link>
                  </div>
                  <div>
                    <span className="mb-1 block text-[10px] text-slate-400 xl:hidden">
                      Priority
                    </span>
                    <SupportBadge status={entry.priority} />
                  </div>
                  <div className="min-w-0">
                    <span className="mb-1 block text-[10px] text-slate-400 xl:hidden">Owner</span>
                    <p className="break-words text-xs text-slate-500">
                      {entry.owner?.fullName || 'Unassigned'}
                    </p>
                  </div>
                  <div>
                    <span className="mb-1 block text-[10px] text-slate-400 xl:hidden">Status</span>
                    <SupportBadge status={entry.status} />
                  </div>
                </li>
              ))}
            </ul>
          </>
        ) : (
          <div className="p-5">
            <SupportEmpty
              icon={MessageSquare}
              title={state.error ? 'Cases unavailable' : 'No matching cases'}
              description={
                state.error
                  ? 'Retry loading customer cases to continue.'
                  : filter || status
                    ? 'Try another search or clear your filters.'
                    : 'Customer support cases will appear here.'
              }
            />
          </div>
        )}
        {state.data && (
          <SupportPagination page={page} total={state.data.total} onChange={setPage} />
        )}
      </section>
      {(filter || status) && (
        <button
          type="button"
          onClick={() => {
            setSearch('');
            setFilter('');
            setStatus('');
            setPage(1);
          }}
          className="min-h-10 text-xs font-semibold text-brand-blue"
        >
          Clear filters
        </button>
      )}
      {selected && (
        <CasePanel
          key={selected}
          caseId={selected}
          onClose={() => setSelected('')}
          onSaved={state.refresh}
        />
      )}
    </SupportShell>
  );
}

type CompletedSales = {
  leads: { id: string; vehicle: { year: number; make: string; model: string } | null }[];
  imports: {
    id: string;
    reference: string;
    preferredMake: string;
    preferredModel: string | null;
  }[];
};
function CreateCase({
  afterSales,
  owners,
  onSaved,
}: {
  afterSales: boolean;
  owners: Owner[];
  onSaved: (entry: SupportCase) => void;
}) {
  const [customer, setCustomer] = useState<Contact | null>(null);
  const [subject, setSubject] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState(afterSales ? 'SERVICE' : 'GENERAL');
  const [priority, setPriority] = useState('NORMAL');
  const [owner, setOwner] = useState('');
  const [completed, setCompleted] = useState<CompletedSales | null>(null);
  const [sale, setSale] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    if (!customer || category === 'GENERAL') return;
    let active = true;
    void supportRequest<CompletedSales>(`customers/${customer.id}/completed-sales`)
      .then((value) => {
        if (active) setCompleted(value);
      })
      .catch((cause) => {
        if (active)
          setError(cause instanceof Error ? cause.message : 'Could not load completed purchases.');
      });
    return () => {
      active = false;
    };
  }, [customer, category]);
  async function submit(event: FormEvent) {
    event.preventDefault();
    if (busy || !customer) return;
    setBusy(true);
    setError('');
    try {
      const linked = sale.startsWith('lead:')
        ? { leadId: sale.slice(5) }
        : sale.startsWith('import:')
          ? { importRequestId: sale.slice(7) }
          : {};
      const result = await supportRequest<SupportCase>('cases', {
        method: 'POST',
        body: JSON.stringify({
          customerId: customer.id,
          subject,
          description,
          category,
          priority,
          ownerId: owner || null,
          ...(category !== 'GENERAL' ? linked : {}),
        }),
      });
      onSaved(result);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not create support case.');
    } finally {
      setBusy(false);
    }
  }
  return (
    <form onSubmit={submit} className="space-y-4 rounded-xl border border-slate-200 bg-white p-5">
      <h2 className="text-sm font-semibold text-brand-navy">
        New {afterSales ? 'after-sales' : 'support'} case
      </h2>
      {error && (
        <p role="alert" className="text-sm text-red-700">
          {error}
        </p>
      )}
      <CustomerPicker
        value={customer}
        onChange={(value) => {
          setCustomer(value);
          setSale('');
          setCompleted(null);
          setError('');
        }}
      />
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="text-sm">
          Category
          <BossSelect
            value={category}
            onChange={(event) => {
              setCategory(event.target.value);
              setSale('');
            }}
            className={supportInput}
          >
            {Object.entries(categoryLabels)
              .filter(([key]) => !afterSales || key !== 'GENERAL')
              .map(([key, value]) => (
                <option key={key} value={key}>
                  {value}
                </option>
              ))}
          </BossSelect>
        </label>
        <label className="text-sm">
          Priority
          <BossSelect
            value={priority}
            onChange={(event) => setPriority(event.target.value)}
            className={supportInput}
          >
            {priorities.map((item) => (
              <option key={item} value={item}>
                {label(item)}
              </option>
            ))}
          </BossSelect>
        </label>
      </div>
      {category !== 'GENERAL' && (
        <label className="block text-sm">
          Completed purchase
          <BossSelect
            required
            value={sale}
            onChange={(event) => setSale(event.target.value)}
            className={supportInput}
          >
            <option value="">Select a won enquiry or delivered import</option>
            {completed?.leads.map((item) => (
              <option key={item.id} value={`lead:${item.id}`}>
                Won enquiry:{' '}
                {item.vehicle
                  ? `${item.vehicle.year} ${item.vehicle.make} ${item.vehicle.model}`
                  : item.id}
              </option>
            ))}
            {completed?.imports.map((item) => (
              <option key={item.id} value={`import:${item.id}`}>
                {item.reference}: {item.preferredMake} {item.preferredModel}
              </option>
            ))}
          </BossSelect>
          {completed && !completed.leads.length && !completed.imports.length && (
            <span className="mt-2 block text-xs text-slate-500">
              This customer has no won enquiries or delivered imports to link.
            </span>
          )}
        </label>
      )}
      <OwnerPicker value={owner} onChange={setOwner} owners={owners} />
      <label className="block text-sm">
        Subject
        <input
          required
          maxLength={240}
          value={subject}
          onChange={(event) => setSubject(event.target.value)}
          className={supportInput}
        />
      </label>
      <label className="block text-sm">
        Description
        <textarea
          required
          maxLength={5000}
          value={description}
          onChange={(event) => setDescription(event.target.value)}
          className={`${supportInput} h-28 py-3`}
        />
      </label>
      <button
        disabled={busy || !customer || (category !== 'GENERAL' && !sale)}
        className={supportButton}
      >
        {busy ? 'Saving...' : 'Create case'}
      </button>
    </form>
  );
}

function CasePanel({
  caseId,
  onClose,
  onSaved,
}: {
  caseId: string;
  onClose: () => void;
  onSaved: () => void;
}) {
  const panelRef = useRef<HTMLElement>(null);
  useEffect(() => {
    panelRef.current?.scrollIntoView({ block: 'start' });
    panelRef.current?.focus({ preventScroll: true });
  }, []);
  const state = useSupportData<CaseDetail>(`cases/${caseId}`);
  return (
    <section
      ref={panelRef}
      id="support-case-detail"
      tabIndex={-1}
      aria-label="Selected support case"
      className="scroll-mt-20 space-y-4 rounded-lg border border-slate-200 bg-white p-6"
    >
      <div className="flex justify-between gap-3">
        <h2 className="text-sm font-semibold text-brand-navy">Case details</h2>
        <button type="button" onClick={onClose} className="text-sm font-semibold text-brand-blue">
          Close details
        </button>
      </div>
      {state.loading && <p className="text-sm text-slate-500">Loading case...</p>}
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
          <h3 className="font-bold">{state.data.subject}</h3>
          <p className="whitespace-pre-wrap text-sm leading-6 text-slate-600">
            {state.data.description}
          </p>
          <p className="text-xs text-slate-500">
            {state.data.customer.fullName || state.data.customer.email} &middot;{' '}
            {categoryLabels[state.data.category]} &middot; {label(state.data.status)}
            {state.data.importRequest && ` · Import ${state.data.importRequest.reference}`}
            {state.data.lead && ` · Won enquiry ${state.data.lead.id}`}
          </p>
          {state.canManage && (
            <CaseEditor
              key={state.data.updatedAt}
              entry={state.data}
              owners={state.owners}
              onSaved={() => {
                state.refresh();
                onSaved();
              }}
            />
          )}
          <h3 className="border-t pt-4 font-semibold">Internal notes &amp; history</h3>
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
function CaseEditor({
  entry,
  owners,
  onSaved,
}: {
  entry: CaseDetail;
  owners: Owner[];
  onSaved: () => void;
}) {
  const [status, setStatus] = useState(entry.status);
  const [priority, setPriority] = useState(entry.priority);
  const [owner, setOwner] = useState(entry.ownerId ?? '');
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  async function save(event: FormEvent) {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    setError('');
    try {
      await supportRequest(`cases/${entry.id}`, {
        method: 'PATCH',
        body: JSON.stringify({
          expectedUpdatedAt: entry.updatedAt,
          status,
          priority,
          ownerId: owner || null,
          note,
        }),
      });
      onSaved();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not save case.');
    } finally {
      setBusy(false);
    }
  }
  return (
    <form onSubmit={save} className="space-y-4 rounded-lg bg-slate-50 p-4">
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
            {caseStatuses.map((item) => (
              <option key={item} value={item}>
                {label(item)}
              </option>
            ))}
          </BossSelect>
        </label>
        <label className="text-sm">
          Priority
          <BossSelect
            value={priority}
            onChange={(event) => setPriority(event.target.value)}
            className={supportInput}
          >
            {priorities.map((item) => (
              <option key={item} value={item}>
                {label(item)}
              </option>
            ))}
          </BossSelect>
        </label>
        <OwnerPicker value={owner} onChange={setOwner} owners={owners} />
      </div>
      <label className="block text-sm">
        Internal note
        <textarea
          required
          maxLength={5000}
          value={note}
          onChange={(event) => setNote(event.target.value)}
          className={`${supportInput} h-24 py-3`}
          placeholder="Record the update or resolution. Staff only."
        />
      </label>
      <button disabled={busy || !note.trim()} className={supportButton}>
        {busy ? 'Saving...' : 'Save case update'}
      </button>
    </form>
  );
}
