import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Link } from 'react-router-dom';
import { KeyRound } from 'lucide-react';
import { forgotPasswordSchema, resetPasswordSchema } from '@birthdaywisher/validation';
import type { z } from 'zod';
import { apiClient } from '../lib/api.ts';

type ForgotForm = z.infer<typeof forgotPasswordSchema>;
type ResetForm = z.infer<typeof resetPasswordSchema>;

export function ForgotPasswordPage() {
  const [step, setStep] = useState<'request' | 'reset' | 'done'>('request');
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const forgotForm = useForm<ForgotForm>({
    resolver: zodResolver(forgotPasswordSchema),
  });

  const resetForm = useForm<ResetForm>({
    resolver: zodResolver(resetPasswordSchema),
  });

  const handleRequest = async (values: ForgotForm) => {
    setErrorMessage(null);
    try {
      const res = await apiClient.post('/auth/forgot-password', values);
      setStatusMessage(res.data.message);
      setStep('reset');
    } catch {
      setErrorMessage('Failed to process password reset request.');
    }
  };

  const handleReset = async (values: ResetForm) => {
    setErrorMessage(null);
    try {
      await apiClient.post('/auth/reset-password', values);
      setStep('done');
    } catch (err: unknown) {
      const msg =
        (err as { response?: { data?: { error?: { message?: string } } } })?.response?.data?.error
          ?.message ?? 'Reset failed. Check your token and try again.';
      setErrorMessage(msg);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center p-6 bg-slate-50 dark:bg-slate-950">
      <div className="max-w-md w-full rounded-2xl border border-slate-200 bg-white p-8 shadow-sm dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-center gap-3 mb-6">
          <div className="h-10 w-10 rounded-xl bg-indigo-600 text-white flex items-center justify-center">
            <KeyRound className="h-5 w-5" />
          </div>
          <div>
            <h1 className="text-xl font-semibold">Reset your password</h1>
            <p className="text-sm text-slate-500 dark:text-slate-400">
              Recover access to your account
            </p>
          </div>
        </div>

        {statusMessage && (
          <div className="mb-4 rounded-lg border border-indigo-200 bg-indigo-50 px-4 py-3 text-sm text-indigo-800 dark:border-indigo-900/50 dark:bg-indigo-950/40 dark:text-indigo-200">
            {statusMessage}
          </div>
        )}

        {errorMessage && (
          <div className="mb-4 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700 dark:border-red-900/50 dark:bg-red-950/40 dark:text-red-300">
            {errorMessage}
          </div>
        )}

        {step === 'request' && (
          <form onSubmit={forgotForm.handleSubmit(handleRequest)} className="space-y-4">
            <div>
              <label className="block text-sm font-medium mb-1.5" htmlFor="forgot-email">
                Email address
              </label>
              <input
                id="forgot-email"
                type="email"
                {...forgotForm.register('email')}
                className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm outline-none focus:border-indigo-500 dark:border-slate-700 dark:bg-slate-950"
                placeholder="you@example.com"
              />
              {forgotForm.formState.errors.email && (
                <p className="mt-1 text-xs text-red-600">
                  {forgotForm.formState.errors.email.message}
                </p>
              )}
            </div>
            <button
              type="submit"
              disabled={forgotForm.formState.isSubmitting}
              className="w-full rounded-lg bg-indigo-600 px-4 py-2.5 text-sm font-medium text-white hover:bg-indigo-700 disabled:opacity-60"
            >
              {forgotForm.formState.isSubmitting ? 'Sending...' : 'Send reset instructions'}
            </button>
          </form>
        )}

        {step === 'reset' && (
          <form onSubmit={resetForm.handleSubmit(handleReset)} className="space-y-4">
            <div>
              <label className="block text-sm font-medium mb-1.5" htmlFor="reset-token">
                Reset token
              </label>
              <input
                id="reset-token"
                type="text"
                {...resetForm.register('token')}
                className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm outline-none focus:border-indigo-500 dark:border-slate-700 dark:bg-slate-950"
                placeholder="Paste reset token"
              />
              {resetForm.formState.errors.token && (
                <p className="mt-1 text-xs text-red-600">
                  {resetForm.formState.errors.token.message}
                </p>
              )}
            </div>
            <div>
              <label className="block text-sm font-medium mb-1.5" htmlFor="new-password">
                New password
              </label>
              <input
                id="new-password"
                type="password"
                {...resetForm.register('newPassword')}
                className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm outline-none focus:border-indigo-500 dark:border-slate-700 dark:bg-slate-950"
                placeholder="Minimum 8 characters"
              />
              {resetForm.formState.errors.newPassword && (
                <p className="mt-1 text-xs text-red-600">
                  {resetForm.formState.errors.newPassword.message}
                </p>
              )}
            </div>
            <button
              type="submit"
              disabled={resetForm.formState.isSubmitting}
              className="w-full rounded-lg bg-indigo-600 px-4 py-2.5 text-sm font-medium text-white hover:bg-indigo-700 disabled:opacity-60"
            >
              {resetForm.formState.isSubmitting ? 'Resetting...' : 'Reset password'}
            </button>
          </form>
        )}

        {step === 'done' && (
          <div className="space-y-4">
            <p className="text-sm text-emerald-600 dark:text-emerald-400">
              Your password has been updated. All previous sessions were signed out.
            </p>
            <Link
              to="/login"
              className="block w-full text-center rounded-lg bg-indigo-600 px-4 py-2.5 text-sm font-medium text-white hover:bg-indigo-700"
            >
              Return to Sign in
            </Link>
          </div>
        )}

        <p className="mt-6 text-center text-sm text-slate-500">
          <Link to="/login" className="font-medium text-indigo-600 hover:text-indigo-500">
            Back to Sign in
          </Link>
        </p>
      </div>
    </div>
  );
}
