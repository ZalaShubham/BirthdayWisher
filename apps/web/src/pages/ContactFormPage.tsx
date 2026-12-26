import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useQuery } from '@tanstack/react-query';
import { useNavigate, useParams } from 'react-router-dom';
import { CONSENT_STATUSES, SENDING_MODES } from '@birthdaywisher/constants';
import { contactCreateSchema } from '@birthdaywisher/validation';
import type { ApiResponse, ContactDTO, WishTemplateDTO } from '@birthdaywisher/shared-types';
import type { z } from 'zod';
import { apiClient } from '../lib/api.ts';

type ContactFormInput = z.input<typeof contactCreateSchema>;

export function ContactFormPage() {
  const { id } = useParams();
  const isEdit = Boolean(id);
  const navigate = useNavigate();
  const [serverError, setServerError] = useState<string | null>(null);
  const [loadingExisting, setLoadingExisting] = useState(isEdit);

  const { data: templates = [] } = useQuery({
    queryKey: ['wish-templates'],
    queryFn: async () => {
      const res = await apiClient.get<ApiResponse<WishTemplateDTO[]>>('/templates');
      return res.data.data ?? [];
    },
  });

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<ContactFormInput>({
    resolver: zodResolver(contactCreateSchema),
    defaultValues: {
      consentStatus: 'unknown',
      sendingMode: 'manual_reminder',
      enabled: true,
    },
  });

  useEffect(() => {
    if (!id) return;
    apiClient
      .get<ApiResponse<ContactDTO>>(`/contacts/${id}`)
      .then((res) => {
        const c = res.data.data!;
        reset({
          fullName: c.fullName,
          firstName: c.firstName,
          phoneNumber: c.phoneNumber,
          email: c.email ?? '',
          birthdayDay: c.birthdayDay,
          birthdayMonth: c.birthdayMonth,
          birthYear: c.birthYear ?? null,
          relationship: c.relationship ?? '',
          notes: c.notes ?? '',
          consentStatus: c.consentStatus,
          sendingMode: c.sendingMode,
          preferredTemplateId: c.preferredTemplateId ?? undefined,
          customSendTime: c.customSendTime ?? undefined,
          enabled: c.enabled,
        });
      })
      .catch(() => setServerError('Failed to load contact.'))
      .finally(() => setLoadingExisting(false));
  }, [id, reset]);

  const onSubmit = async (values: ContactFormInput) => {
    setServerError(null);
    try {
      if (isEdit) {
        await apiClient.patch(`/contacts/${id}`, values);
        navigate(`/contacts/${id}`);
      } else {
        const res = await apiClient.post<ApiResponse<ContactDTO>>('/contacts', values);
        navigate(`/contacts/${res.data.data!.id}`);
      }
    } catch (err: unknown) {
      const msg =
        (err as { response?: { data?: { error?: { message?: string } } } })?.response?.data?.error
          ?.message ?? 'Failed to save contact.';
      setServerError(msg);
    }
  };

  if (loadingExisting) {
    return <div className="p-8 text-sm text-slate-500">Loading contact...</div>;
  }

  return (
    <div className="max-w-2xl mx-auto space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">
          {isEdit ? 'Edit Contact' : 'Add Contact'}
        </h1>
        <p className="text-sm text-slate-500 dark:text-slate-400">
          Store birthday details, international phone number, and consent status.
        </p>
      </div>

      {serverError && (
        <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700 dark:border-red-900/50 dark:bg-red-950/40 dark:text-red-300">
          {serverError}
        </div>
      )}

      <form
        onSubmit={handleSubmit(onSubmit)}
        className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900 space-y-4"
      >
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-medium mb-1">Full Name *</label>
            <input
              type="text"
              {...register('fullName')}
              className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
            />
            {errors.fullName && (
              <p className="mt-1 text-xs text-red-600">{errors.fullName.message}</p>
            )}
          </div>
          <div>
            <label className="block text-sm font-medium mb-1">First Name (Optional)</label>
            <input
              type="text"
              {...register('firstName')}
              className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-medium mb-1">Phone (E.164) *</label>
            <input
              type="text"
              placeholder="+919876543210"
              {...register('phoneNumber')}
              className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
            />
            {errors.phoneNumber && (
              <p className="mt-1 text-xs text-red-600">{errors.phoneNumber.message}</p>
            )}
          </div>
          <div>
            <label className="block text-sm font-medium mb-1">Email (Optional)</label>
            <input
              type="email"
              {...register('email')}
              className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
            />
          </div>
        </div>

        <div className="grid grid-cols-3 gap-4">
          <div>
            <label className="block text-sm font-medium mb-1">Birth Day *</label>
            <input
              type="number"
              min={1}
              max={31}
              {...register('birthdayDay', { valueAsNumber: true })}
              className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
            />
            {errors.birthdayDay && (
              <p className="mt-1 text-xs text-red-600">{errors.birthdayDay.message}</p>
            )}
          </div>
          <div>
            <label className="block text-sm font-medium mb-1">Birth Month *</label>
            <input
              type="number"
              min={1}
              max={12}
              {...register('birthdayMonth', { valueAsNumber: true })}
              className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
            />
          </div>
          <div>
            <label className="block text-sm font-medium mb-1">Birth Year</label>
            <input
              type="number"
              placeholder="Optional"
              {...register('birthYear', {
                setValueAs: (v) => (v === '' || v === null ? null : Number(v)),
              })}
              className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div>
            <label className="block text-sm font-medium mb-1">Relationship</label>
            <input
              type="text"
              placeholder="Friend, Family, Colleague"
              {...register('relationship')}
              className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
            />
          </div>
          <div>
            <label className="block text-sm font-medium mb-1">WhatsApp Consent</label>
            <select
              {...register('consentStatus')}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
            >
              {CONSENT_STATUSES.map((s) => (
                <option key={s} value={s}>
                  {s.replace('_', ' ')}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-sm font-medium mb-1">Sending Mode</label>
            <select
              {...register('sendingMode')}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
            >
              {SENDING_MODES.map((m) => (
                <option key={m} value={m}>
                  {m.replace('_', ' ')}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div>
          <label className="block text-sm font-medium mb-1">Preferred Wish Template</label>
          <select
            {...register('preferredTemplateId')}
            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
          >
            <option value="">Use default template</option>
            {templates.map((t) => (
              <option key={t.id} value={t.id}>
                {t.name}
                {t.isDefault ? ' (Default)' : ''}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="block text-sm font-medium mb-1">Notes</label>
          <textarea
            rows={3}
            {...register('notes')}
            className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
          />
        </div>

        <label className="flex items-center gap-2 text-sm cursor-pointer">
          <input
            type="checkbox"
            {...register('enabled')}
            className="h-4 w-4 rounded border-slate-300 text-indigo-600"
          />
          Enable birthday reminders/automation for this contact
        </label>

        <div className="flex items-center gap-3 pt-2">
          <button
            type="submit"
            disabled={isSubmitting}
            className="rounded-lg bg-indigo-600 px-5 py-2 text-sm font-medium text-white hover:bg-indigo-700 disabled:opacity-60"
          >
            {isSubmitting ? 'Saving...' : isEdit ? 'Save Changes' : 'Create Contact'}
          </button>
          <button
            type="button"
            onClick={() => navigate('/contacts')}
            className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium dark:border-slate-700"
          >
            Cancel
          </button>
        </div>
      </form>
    </div>
  );
}
