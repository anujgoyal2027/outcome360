'use client';

import React, { Suspense, useEffect, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { ArrowLeft, CheckCircle2, Lock } from 'lucide-react';
import { Outcome360Logo } from '@/components/Outcome360Logo';

function ResetPasswordForm() {
  const searchParams = useSearchParams();
  const token = searchParams.get('token') ?? '';

  const [validating, setValidating] = useState(true);
  const [tokenValid, setTokenValid] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);

  useEffect(() => {
    let active = true;
    async function validate() {
      if (!token) {
        if (active) {
          setError('Missing reset token.');
          setValidating(false);
        }
        return;
      }
      try {
        const res = await fetch(`/api/auth/reset-password?token=${encodeURIComponent(token)}`, {
          cache: 'no-store',
        });
        const json = await res.json();
        if (active) {
          if (res.ok && json.valid) {
            setTokenValid(true);
            setEmail(json.email ?? '');
          } else {
            setError(json.error ?? 'Reset link is invalid or expired.');
          }
        }
      } catch (err) {
        console.error(err);
        if (active) setError('Unable to validate reset link.');
      } finally {
        if (active) setValidating(false);
      }
    }
    validate();
    return () => {
      active = false;
    };
  }, [token]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (password !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      const res = await fetch('/api/auth/reset-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        cache: 'no-store',
        body: JSON.stringify({ token, password }),
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error ?? 'Failed to update password.');
        return;
      }
      setSuccess(true);
    } catch (err) {
      console.error(err);
      setError('Network error while resetting password.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-8 shadow-sm space-y-6">
      <div className="space-y-2">
        <Outcome360Logo />
        <h1 className="text-xl font-extrabold text-slate-900 pt-2">Reset Password</h1>
        {email && (
          <p className="text-xs text-slate-500">
            Setting new password for <span className="font-semibold text-slate-700">{email}</span>
          </p>
        )}
      </div>

      {validating ? (
        <p className="text-sm text-slate-500 py-4">Validating reset link...</p>
      ) : success ? (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-4 space-y-3">
          <div className="flex items-center gap-2 text-emerald-800 font-bold text-sm">
            <CheckCircle2 className="h-4 w-4" />
            Password Updated
          </div>
          <p className="text-xs text-emerald-900">
            Your password has been updated in Prisma. You can now return to the login portal.
          </p>
          <Link
            href="/login"
            className="inline-flex w-full items-center justify-center rounded-xl bg-[#F15A24] px-4 py-2.5 text-xs font-semibold text-white shadow-xs hover:bg-[#d94e1c]"
          >
            Go to Sign In
          </Link>
        </div>
      ) : !tokenValid ? (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-3 text-xs font-semibold text-rose-700">
          {error ?? 'Invalid or expired reset link.'}
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-4">
          {error && (
            <div className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-semibold text-rose-700">
              {error}
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              New Password
            </label>
            <div className="relative">
              <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="password"
                required
                minLength={6}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Minimum 6 characters"
                className="w-full pl-9 pr-3.5 py-2.5 text-sm rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-[#F15A24]/30 focus:border-[#F15A24]"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Confirm New Password
            </label>
            <div className="relative">
              <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="password"
                required
                minLength={6}
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="Re-enter new password"
                className="w-full pl-9 pr-3.5 py-2.5 text-sm rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-[#F15A24]/30 focus:border-[#F15A24]"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full rounded-xl bg-[#F15A24] px-4 py-2.5 text-sm font-semibold text-white shadow-xs hover:bg-[#d94e1c] disabled:opacity-60 cursor-pointer"
          >
            {submitting ? 'Updating Password...' : 'Update Password'}
          </button>
        </form>
      )}

      <div className="pt-2 border-t border-slate-100">
        <Link
          href="/login"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 hover:text-slate-900"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to Sign In
        </Link>
      </div>
    </div>
  );
}

export default function ResetPasswordPage() {
  return (
    <div className="min-h-screen bg-[#F6F7F9] flex items-center justify-center p-4">
      <Suspense fallback={<div className="text-sm text-slate-500">Loading...</div>}>
        <ResetPasswordForm />
      </Suspense>
    </div>
  );
}
