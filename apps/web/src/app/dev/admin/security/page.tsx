'use client';
import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import {
  AuthenticatorSetup,
  type AuthenticatorEnrollment,
} from '@/components/admin/authenticator-setup';
import { SettingsPage } from '@/components/admin/settings-preview';
import {
  adminRequest,
  getStaffToken,
  setStaffToken,
  type StaffAccount,
} from '@/lib/admin-foundation';

type Session = { id: string; createdAt: string; expiresAt: string; current: boolean };
type Rotation = { manualKey: string; otpauthUri: string };
type Codes = { recoveryCodes: string[] };
// A rejected password or MFA code is a form error, not proof that the session expired.
function securityRequest<T>(path: string, options: RequestInit = {}) {
  return adminRequest<T>(path, options, false);
}
export default function SecurityPage() {
  const router = useRouter();
  const [sessions, setSessions] = useState<Session[]>([]);
  const [password, setPassword] = useState('');
  const [code, setCode] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [rotation, setRotation] = useState<Rotation | null>(null);
  const [rotationCode, setRotationCode] = useState('');
  const [codes, setCodes] = useState<string[]>([]);
  const [mfaMethod, setMfaMethod] = useState<'EMAIL' | 'TOTP'>('TOTP');
  const [methodChange, setMethodChange] = useState<'EMAIL' | 'TOTP' | null>(null);
  const [methodEnrollment, setMethodEnrollment] = useState<AuthenticatorEnrollment | null>(null);
  const [methodCode, setMethodCode] = useState('');
  const [mustSignIn, setMustSignIn] = useState(false);
  const [switchRequested, setSwitchRequested] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);
  const load = useCallback(async () => {
    if (!getStaffToken()) return;
    try {
      const [active, account] = await Promise.all([
        adminRequest<Session[]>('auth/sessions'),
        adminRequest<StaffAccount>('auth/me'),
      ]);
      setSessions(active);
      setMfaMethod(account.mfaMethod === 'EMAIL' ? 'EMAIL' : 'TOTP');
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not load account security.');
    }
  }, []);
  useEffect(() => {
    const timer = setTimeout(() => {
      void load();
    }, 0);
    return () => clearTimeout(timer);
  }, [load]);
  async function run(task: () => Promise<unknown>, message: string, reload = true) {
    setBusy(true);
    setError('');
    setNotice('');
    setCodes([]);
    try {
      await task();
      setNotice(message);
      if (reload) await load();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Request failed.');
    } finally {
      setBusy(false);
    }
  }
  function signOut() {
    setStaffToken('');
    router.push('/dev/admin/login');
  }
  function changePassword(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void run(async () => {
      await securityRequest('auth/security/password', {
        method: 'POST',
        body: JSON.stringify({ password, code, newPassword }),
      });
      setPassword('');
      setCode('');
      setNewPassword('');
    }, 'Password changed. Other sessions have been revoked.');
  }
  function startRotation() {
    void run(
      async () =>
        setRotation(
          await securityRequest<Rotation>('auth/security/mfa/rotate/start', {
            method: 'POST',
            body: JSON.stringify({ password, code }),
          }),
        ),
      'Add the new key to your authenticator, then confirm a code.',
    );
  }
  function confirmRotation(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void run(
      async () => {
        const result = await securityRequest<Codes>('auth/security/mfa/rotate/confirm', {
          method: 'POST',
          body: JSON.stringify({ code: rotationCode }),
        });
        setCodes(result.recoveryCodes);
        setRotation(null);
        setStaffToken('');
        setSessions([]);
        setMustSignIn(true);
      },
      'Authenticator changed. Save these recovery codes, then sign in again.',
      false,
    );
  }
  function rotateCodes() {
    void run(async () => {
      const result = await securityRequest<Codes>('auth/security/recovery-codes/rotate', {
        method: 'POST',
        body: JSON.stringify({ password, code }),
      });
      setCodes(result.recoveryCodes);
    }, 'New recovery codes generated. Save them now; the old codes no longer work.');
  }
  function sendSecurityEmail() {
    void run(
      () => securityRequest('auth/security/email/send', { method: 'POST' }),
      'A code was sent to your work email. Enter it as your security proof.',
      false,
    );
  }
  function openMethodSwitch() {
    if (busy) return;
    setPassword('');
    setCode('');
    setMethodCode('');
    setMethodChange(null);
    setMethodEnrollment(null);
    setRotation(null);
    setSwitchRequested(true);
    void run(
      async () => {
        const account = await adminRequest<StaffAccount>('auth/me');
        setMfaMethod(account.mfaMethod === 'EMAIL' ? 'EMAIL' : 'TOTP');
      },
      'Enter your current password and verification code to continue.',
      false,
    );
  }
  function startMethodChange(target: 'EMAIL' | 'TOTP') {
    void run(
      async () => {
        const result = await securityRequest<
          Rotation & { method: 'EMAIL' | 'TOTP'; sent?: boolean }
        >('auth/security/mfa/method/start', {
          method: 'POST',
          body: JSON.stringify({ password, code, method: target }),
        });
        setSwitchRequested(false);
        setMethodChange(target);
        setMethodCode('');
        setMethodEnrollment(target === 'TOTP' ? result : null);
        setRotation(null);
        setPassword('');
        setCode('');
      },
      target === 'EMAIL'
        ? 'A confirmation code was sent to your work email.'
        : 'Add the new key to Google Authenticator and confirm its code.',
      false,
    );
  }
  function confirmMethodChange(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!methodChange) return;
    void run(
      async () => {
        const result = await securityRequest<Codes>('auth/security/mfa/method/confirm', {
          method: 'POST',
          body: JSON.stringify({ method: methodChange, code: methodCode }),
        });
        setCodes(result.recoveryCodes);
        setMethodChange(null);
        setMethodEnrollment(null);
        setStaffToken('');
        setSessions([]);
        setMustSignIn(true);
      },
      'Method changed. Save the new recovery codes, then sign in again.',
      false,
    );
  }
  return (
    <SettingsPage
      current="security"
      title="Account security"
      description="Manage your password, verification method, recovery codes, and active sessions."
    >
      {error && (
        <p role="alert" className="rounded-lg bg-red-50 p-4 text-sm text-red-700">
          {error}
        </p>
      )}
      {notice && (
        <p role="status" className="rounded-lg bg-emerald-50 p-4 text-sm text-emerald-800">
          {notice}
        </p>
      )}
      {codes.length > 0 && (
        <section className="rounded-lg border border-amber-300 bg-amber-50 p-5">
          <h2 className="font-bold">Save your new recovery codes</h2>
          <p className="mt-1 text-sm">
            Each code works once. Store them in a safe place; they will not be shown again.
          </p>
          <ul className="mt-3 grid grid-cols-2 gap-2 font-mono text-sm">
            {codes.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
          {mustSignIn && (
            <button
              onClick={signOut}
              className="mt-4 rounded-lg bg-brand-navy hover:bg-brand-blue px-4 py-2 text-sm text-white"
            >
              I saved the codes · Sign in again
            </button>
          )}
        </section>
      )}
      {!mustSignIn && (
        <div className="grid gap-5 xl:grid-cols-2">
          <section className="rounded-lg border border-slate-200 bg-white p-5 sm:p-6">
            <h2 className="text-sm font-semibold text-brand-navy">Security proof</h2>
            <p className="mt-1 text-sm text-slate-500">
              Your current password and a fresh {mfaMethod === 'EMAIL' ? 'email' : 'authenticator'}{' '}
              code are required for changes.
            </p>
            <div className="mt-4 space-y-3">
              <label className="block text-sm">
                Current password
                <input
                  type="password"
                  autoComplete="current-password"
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  className="mt-2 h-11 w-full rounded-lg border border-slate-200 bg-white px-3 outline-none focus:border-brand-blue focus:ring-2 focus:ring-brand-blue/15"
                />
              </label>
              <label className="block text-sm">
                {mfaMethod === 'EMAIL' ? 'Email' : 'Authenticator'} code
                <input
                  inputMode="numeric"
                  maxLength={6}
                  value={code}
                  onChange={(event) => setCode(event.target.value.replace(/\D/g, '').slice(0, 6))}
                  className="mt-2 h-11 w-full rounded-lg border border-slate-200 bg-white px-3 outline-none focus:border-brand-blue focus:ring-2 focus:ring-brand-blue/15"
                />
              </label>
              {mfaMethod === 'EMAIL' && (
                <button
                  type="button"
                  disabled={busy}
                  onClick={sendSecurityEmail}
                  className="text-sm font-semibold text-brand-blue disabled:opacity-50"
                >
                  Send a security code to my email
                </button>
              )}
            </div>
            <form onSubmit={changePassword} className="mt-5 border-t pt-4">
              <label className="block text-sm">
                New password
                <input
                  required
                  type="password"
                  minLength={12}
                  maxLength={128}
                  autoComplete="new-password"
                  value={newPassword}
                  onChange={(event) => setNewPassword(event.target.value)}
                  className="mt-2 h-11 w-full rounded-lg border border-slate-200 bg-white px-3 outline-none focus:border-brand-blue focus:ring-2 focus:ring-brand-blue/15"
                />
              </label>
              <button
                disabled={busy || !password || code.length !== 6}
                className="mt-4 rounded-lg bg-brand-navy hover:bg-brand-blue px-4 py-2 text-sm font-semibold text-white disabled:opacity-50"
              >
                Change password
              </button>
            </form>
          </section>
          <section className="rounded-lg border border-slate-200 bg-white p-5 sm:p-6">
            <h2 className="text-sm font-semibold text-brand-navy">Verification method</h2>
            <p className="mt-1 text-sm text-slate-500">
              Current method:{' '}
              <strong>{mfaMethod === 'EMAIL' ? 'Email code' : 'Google Authenticator'}</strong>. Your
              current method stays active until you confirm the new method. After confirmation, save
              your new recovery codes and sign in again.
            </p>
            <div className="mt-5 flex flex-wrap gap-2">
              <button
                type="button"
                onClick={openMethodSwitch}
                aria-expanded={switchRequested}
                aria-controls="verification-method-switch"
                className="rounded-lg border border-brand-blue px-4 py-2 text-sm font-semibold text-brand-blue hover:bg-blue-50 focus-visible:outline-2 focus-visible:outline-brand-blue"
              >
                Switch verification method
              </button>
              <button
                type="button"
                disabled={busy || !password || code.length !== 6}
                onClick={rotateCodes}
                className="rounded-lg border px-4 py-2 text-sm font-semibold disabled:opacity-50"
              >
                Replace recovery codes
              </button>
              {mfaMethod === 'TOTP' && (
                <button
                  type="button"
                  disabled={busy || !!methodChange || !!rotation || !password || code.length !== 6}
                  onClick={startRotation}
                  className="rounded-lg border px-4 py-2 text-sm font-semibold disabled:opacity-50"
                >
                  Change authenticator key
                </button>
              )}
            </div>
            {switchRequested && (
              <form
                id="verification-method-switch"
                onSubmit={(event) => {
                  event.preventDefault();
                  startMethodChange(mfaMethod === 'EMAIL' ? 'TOTP' : 'EMAIL');
                }}
                className="mt-5 space-y-4 rounded-lg bg-slate-50 p-4"
              >
                <h3 className="font-semibold text-brand-navy">
                  Switch to {mfaMethod === 'EMAIL' ? 'Google Authenticator' : 'email codes'}
                </h3>
                <p className="text-sm text-slate-600">
                  Enter your current password and a fresh{' '}
                  {mfaMethod === 'EMAIL' ? 'email' : 'authenticator'} code. Then you will set up and
                  confirm the new method.
                </p>
                <label className="block text-sm">
                  Current password
                  <input
                    required
                    type="password"
                    autoComplete="current-password"
                    value={password}
                    onChange={(event) => setPassword(event.target.value)}
                    className="mt-2 h-11 w-full rounded-lg border border-slate-200 bg-white px-3"
                  />
                </label>
                {mfaMethod === 'EMAIL' && (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={sendSecurityEmail}
                    className="text-sm font-semibold text-brand-blue disabled:opacity-50"
                  >
                    Send verification code to my email
                  </button>
                )}
                <label className="block text-sm">
                  Current {mfaMethod === 'EMAIL' ? 'email' : 'authenticator'} code
                  <input
                    required
                    inputMode="numeric"
                    autoComplete="one-time-code"
                    pattern="[0-9]{6}"
                    maxLength={6}
                    value={code}
                    onChange={(event) => setCode(event.target.value.replace(/\D/g, '').slice(0, 6))}
                    className="mt-2 h-11 w-full rounded-lg border border-slate-200 bg-white px-3"
                  />
                </label>
                <div className="flex gap-3">
                  <button
                    disabled={busy || !password || code.length !== 6}
                    className="rounded-lg bg-brand-navy hover:bg-brand-blue px-4 py-2 text-sm font-semibold text-white disabled:opacity-50"
                  >
                    {busy ? 'Verifying...' : 'Continue'}
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => {
                      setSwitchRequested(false);
                      setPassword('');
                      setCode('');
                    }}
                    className="text-sm font-semibold text-slate-600"
                  >
                    Cancel
                  </button>
                </div>
              </form>
            )}
            {methodChange && (
              <form onSubmit={confirmMethodChange} className="mt-5 rounded-lg bg-slate-50 p-4">
                <p className="text-sm font-semibold">
                  Confirm {methodChange === 'EMAIL' ? 'email' : 'Google Authenticator'}
                </p>
                {methodChange === 'TOTP' ? (
                  methodEnrollment && <AuthenticatorSetup {...methodEnrollment} />
                ) : (
                  <p className="mt-2 text-xs">Enter the code sent to your work email.</p>
                )}
                <label className="mt-4 block text-sm">
                  New method code
                  <input
                    required
                    inputMode="numeric"
                    pattern="[0-9]{6}"
                    maxLength={6}
                    value={methodCode}
                    onChange={(event) =>
                      setMethodCode(event.target.value.replace(/\D/g, '').slice(0, 6))
                    }
                    className="mt-2 h-11 w-full rounded-lg border border-slate-200 bg-white px-3 outline-none focus:border-brand-blue focus:ring-2 focus:ring-brand-blue/15"
                  />
                </label>
                <button
                  disabled={busy || methodCode.length !== 6}
                  className="mt-3 rounded-lg bg-brand-navy hover:bg-brand-blue px-4 py-2 text-sm font-semibold text-white disabled:opacity-50"
                >
                  Confirm method change
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => {
                    setMethodChange(null);
                    setMethodEnrollment(null);
                    setMethodCode('');
                  }}
                  className="ml-3 text-sm font-semibold text-slate-600 disabled:opacity-50"
                >
                  Cancel
                </button>
              </form>
            )}
            {rotation && (
              <form onSubmit={confirmRotation} className="mt-5 rounded-lg bg-slate-50 p-4">
                <AuthenticatorSetup {...rotation} />
                <label className="mt-4 block text-sm">
                  Code from new authenticator
                  <input
                    required
                    inputMode="numeric"
                    pattern="[0-9]{6}"
                    maxLength={6}
                    value={rotationCode}
                    onChange={(event) =>
                      setRotationCode(event.target.value.replace(/\D/g, '').slice(0, 6))
                    }
                    className="mt-2 h-11 w-full rounded-lg border border-slate-200 bg-white px-3 outline-none focus:border-brand-blue focus:ring-2 focus:ring-brand-blue/15"
                  />
                </label>
                <button
                  disabled={busy || rotationCode.length !== 6}
                  className="mt-3 rounded-lg bg-brand-navy hover:bg-brand-blue px-4 py-2 text-sm font-semibold text-white disabled:opacity-50"
                >
                  Confirm new authenticator
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => {
                    setRotation(null);
                    setRotationCode('');
                  }}
                  className="ml-3 text-sm font-semibold text-slate-600 disabled:opacity-50"
                >
                  Cancel
                </button>
              </form>
            )}
          </section>
        </div>
      )}
      <section className="rounded-lg border border-slate-200 bg-white p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-sm font-semibold text-brand-navy">Active sessions</h2>
            <p className="mt-1 text-sm text-slate-500">Revoke a device you no longer use.</p>
          </div>
          <button
            disabled={busy || !sessions.length}
            onClick={() => {
              if (window.confirm('Sign out on all devices?'))
                void run(async () => {
                  await adminRequest('auth/logout-all', { method: 'POST' });
                  setStaffToken('');
                  setSessions([]);
                }, 'All sessions revoked. Sign in again.');
            }}
            className="rounded-lg border border-red-200 px-4 py-2 text-sm text-red-700 disabled:opacity-50"
          >
            Sign out everywhere
          </button>
        </div>
        <ul className="mt-4 divide-y divide-slate-100">
          {sessions.map((session) => (
            <li
              key={session.id}
              className="flex flex-wrap items-center justify-between gap-3 py-3 text-sm"
            >
              <span>
                Started {new Date(session.createdAt).toLocaleString()}{' '}
                {session.current && <strong className="text-brand-blue">(current)</strong>}
                <small className="block text-slate-500">
                  Expires {new Date(session.expiresAt).toLocaleString()}
                </small>
              </span>
              <button
                disabled={busy}
                onClick={() =>
                  void run(async () => {
                    await adminRequest(`auth/sessions/${session.id}`, { method: 'DELETE' });
                    if (session.current) setStaffToken('');
                  }, 'Session revoked.')
                }
                className="text-red-700 disabled:opacity-50"
              >
                Revoke
              </button>
            </li>
          ))}
        </ul>
        {!sessions.length && (
          <p className="mt-4 text-sm text-slate-500">Sign in to see active sessions.</p>
        )}
        {!getStaffToken() && (
          <button onClick={signOut} className="mt-4 text-sm font-semibold text-brand-blue">
            Go to sign in
          </button>
        )}
      </section>
    </SettingsPage>
  );
}
