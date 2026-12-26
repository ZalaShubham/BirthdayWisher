import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Edit, RotateCcw, Trash2 } from 'lucide-react';
import type { ApiResponse, ContactDTO } from '@birthdaywisher/shared-types';
import { apiClient } from '../lib/api.ts';

export function ContactDetailsPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const { data: contact, isLoading, isError } = useQuery({
    queryKey: ['contact', id],
    queryFn: async () => {
      const res = await apiClient.get<ApiResponse<ContactDTO>>(`/contacts/${id}`);
      return res.data.data!;
    },
    enabled: Boolean(id),
  });

  const deleteMutation = useMutation({
    mutationFn: () => apiClient.delete(`/contacts/${id}`),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['contacts'] });
      navigate('/contacts');
    },
  });

  const restoreMutation = useMutation({
    mutationFn: () => apiClient.post(`/contacts/${id}/restore`),
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: ['contact', id] }),
  });

  if (isLoading) return <div className="p-8 text-sm text-slate-500">Loading contact...</div>;
  if (isError || !contact) {
    return <div className="p-8 text-sm text-red-600">Contact not found.</div>;
  }

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      <div className="flex items-center justify-between">
        <Link
          to="/contacts"
          className="inline-flex items-center gap-2 text-sm text-slate-500 hover:text-slate-900 dark:hover:text-slate-200"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to Contacts
        </Link>
        <div className="flex items-center gap-2">
          <Link
            to={`/contacts/${contact.id}/edit`}
            className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm font-medium dark:border-slate-700 dark:bg-slate-900"
          >
            <Edit className="h-4 w-4" />
            Edit
          </Link>
          {contact.deletedAt ? (
            <button
              type="button"
              onClick={() => restoreMutation.mutate()}
              className="inline-flex items-center gap-2 rounded-lg bg-emerald-600 px-3.5 py-2 text-sm font-medium text-white"
            >
              <RotateCcw className="h-4 w-4" />
              Restore
            </button>
          ) : (
            <button
              type="button"
              onClick={() => deleteMutation.mutate()}
              className="inline-flex items-center gap-2 rounded-lg bg-red-600 px-3.5 py-2 text-sm font-medium text-white hover:bg-red-700"
            >
              <Trash2 className="h-4 w-4" />
              Delete
            </button>
          )}
        </div>
      </div>

      <div className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900 space-y-4">
        <div>
          <h1 className="text-2xl font-semibold">{contact.fullName}</h1>
          <p className="text-sm text-slate-500">{contact.phoneNumber}</p>
        </div>

        <dl className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-4 border-t border-slate-100 dark:border-slate-800 text-sm">
          <div>
            <dt className="text-slate-500">Birthday</dt>
            <dd className="font-medium mt-0.5">
              {contact.birthdayMonth}/{contact.birthdayDay}
              {contact.birthYear ? `/${contact.birthYear}` : ' (year unknown)'}
            </dd>
          </div>
          <div>
            <dt className="text-slate-500">Relationship</dt>
            <dd className="font-medium mt-0.5">{contact.relationship || '—'}</dd>
          </div>
          <div>
            <dt className="text-slate-500">Consent Status</dt>
            <dd className="font-medium mt-0.5 capitalize">{contact.consentStatus.replace('_', ' ')}</dd>
          </div>
          <div>
            <dt className="text-slate-500">Sending Mode</dt>
            <dd className="font-medium mt-0.5">{contact.sendingMode.replace('_', ' ')}</dd>
          </div>
          <div>
            <dt className="text-slate-500">Email</dt>
            <dd className="font-medium mt-0.5">{contact.email || '—'}</dd>
          </div>
          <div>
            <dt className="text-slate-500">Status</dt>
            <dd className="font-medium mt-0.5">
              {contact.deletedAt ? 'Deleted' : contact.enabled ? 'Enabled' : 'Disabled'}
            </dd>
          </div>
        </dl>

        {contact.notes && (
          <div className="pt-4 border-t border-slate-100 dark:border-slate-800">
            <h2 className="text-xs font-medium uppercase text-slate-500 mb-1">Notes</h2>
            <p className="text-sm whitespace-pre-wrap">{contact.notes}</p>
          </div>
        )}
      </div>
    </div>
  );
}
