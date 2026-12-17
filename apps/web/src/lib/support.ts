'use client';
import { useCallback, useEffect, useState } from 'react';
import { adminRequest, getStaffToken, type StaffAccount } from './admin-foundation';

export type Contact = { id: string; fullName: string | null; email: string; phone: string | null };
export type Owner = { id: string; fullName: string };
export type SupportSummary = {
  generatedAt: string;
  customers: number;
  openCases: number;
  waitingCustomer: number;
  resolvedCases: number;
  dueToday: number;
  overdue: number;
  upcoming: number;
  timezone: string;
  afterSales: Record<string, number>;
};
export type Page<T> = { items: T[]; total: number; page: number; pageSize: number };
export type SupportCustomer = Contact & {
  createdAt: string;
  updatedAt: string;
  _count: {
    leads: number;
    sellRequests: number;
    importRequests: number;
    supportCases: number;
    supportFollowUps: number;
  };
};
export type SupportCase = {
  id: string;
  customerId: string;
  subject: string;
  description: string;
  category: string;
  priority: string;
  status: string;
  ownerId: string | null;
  owner: Owner | null;
  customer: Contact;
  createdAt: string;
  updatedAt: string;
  resolvedAt: string | null;
  lead: {
    id: string;
    status: string;
    vehicle: { year: number; make: string; model: string } | null;
  } | null;
  importRequest: { id: string; reference: string; status: string } | null;
};
export type CaseDetail = SupportCase & {
  activity: {
    id: string;
    action: string;
    newValues: { note?: string; status?: string } | null;
    createdAt: string;
    actor: { fullName: string } | null;
  }[];
};
export type FollowUp = {
  id: string;
  customerId: string;
  title: string;
  notes: string | null;
  dueAt: string;
  status: string;
  ownerId: string | null;
  owner: Owner | null;
  customer: Contact;
  supportCase: { id: string; subject: string } | null;
  createdAt: string;
  updatedAt: string;
  completedAt: string | null;
};
export type CustomerProfile = {
  customer: Contact & { createdAt: string; updatedAt: string; verifiedAt: string };
  leads: {
    id: string;
    status: string;
    createdAt: string;
    vehicle: { year: number; make: string; model: string } | null;
  }[];
  selling: {
    id: string;
    reference: string;
    make: string;
    model: string;
    year: number;
    status: string;
    createdAt: string;
  }[];
  imports: {
    id: string;
    reference: string;
    preferredMake: string;
    preferredModel: string | null;
    status: string;
    createdAt: string;
  }[];
  cases: SupportCase[];
  followUps: FollowUp[];
};
export const supportRequest = <T>(path: string, options: RequestInit = {}) =>
  adminRequest<T>(`admin/support/${path}`, options);
export const supportInput =
  'mt-2 h-11 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm outline-none focus:border-brand-blue focus:ring-2 focus:ring-brand-blue/15';
export const supportButton =
  'inline-flex min-h-11 items-center justify-center rounded-md bg-brand-navy px-4 py-2.5 text-sm font-semibold text-white hover:bg-brand-blue focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-blue disabled:opacity-50';
export const caseStatuses = ['OPEN', 'IN_PROGRESS', 'WAITING_CUSTOMER', 'RESOLVED', 'CLOSED'];
export const followStatuses = ['PENDING', 'COMPLETED', 'CANCELLED'];
export const priorities = ['LOW', 'NORMAL', 'HIGH', 'URGENT'];
export const categoryLabels: Record<string, string> = {
  GENERAL: 'General support',
  SERVICE: 'Vehicle service',
  WARRANTY: 'Warranty & coverage',
  HANDOVER: 'Post-handover care',
};
export const label = (value: string) =>
  value
    .replaceAll('_', ' ')
    .toLowerCase()
    .replace(/^./, (char) => char.toUpperCase());

export function useSupportData<T>(path: string) {
  const [data, setData] = useState<T | null>(null);
  const [summary, setSummary] = useState<SupportSummary | null>(null);
  const [owners, setOwners] = useState<Owner[]>([]);
  const [canManage, setCanManage] = useState(false);
  const [role, setRole] = useState<'super-admin' | 'sales' | 'content'>('sales');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [revision, setRevision] = useState(0);
  const refresh = useCallback(() => setRevision((value) => value + 1), []);
  useEffect(() => {
    let active = true;
    const timer = setTimeout(async () => {
      setError('');
      setLoading(true);
      if (!getStaffToken()) {
        if (active) {
          setError('Sign in to view customer support.');
          setData(null);
          setSummary(null);
          setCanManage(false);
          setLoading(false);
        }
        return;
      }
      try {
        const [result, totals, eligible, account] = await Promise.all([
          supportRequest<T>(path),
          supportRequest<SupportSummary>('summary'),
          supportRequest<Owner[]>('owners'),
          adminRequest<StaffAccount>('auth/me'),
        ]);
        if (active) {
          setData(result);
          setSummary(totals);
          setOwners(eligible);
          setCanManage(account.permissions.includes('support.manage'));
          setRole(
            account.roles.some((item) => item.code === 'super_admin')
              ? 'super-admin'
              : account.roles.some((item) => item.code === 'sales_admin_staff')
                ? 'sales'
                : 'content',
          );
        }
      } catch (cause) {
        if (active) {
          setData(null);
          setSummary(null);
          setCanManage(false);
          setOwners([]);
          setError(cause instanceof Error ? cause.message : 'Could not load customer support.');
        }
      } finally {
        if (active) setLoading(false);
      }
    }, 0);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [path, revision]);
  return { data, summary, owners, canManage, loading, error, refresh, role };
}
