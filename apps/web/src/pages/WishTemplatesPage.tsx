import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Edit, FileText, Plus, Star, Trash2 } from 'lucide-react';
import { TEMPLATE_VARIABLES } from '@birthdaywisher/constants';
import type { ApiResponse, WishTemplateDTO } from '@birthdaywisher/shared-types';
import { apiClient } from '../lib/api.ts';

export function WishTemplatesPage() {
  const queryClient = useQueryClient();
  const [editingId, setEditingId] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [content, setContent] = useState('');
  const [isDefault, setIsDefault] = useState(false);
  const [previewText, setPreviewText] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const { data: templates = [], isLoading } = useQuery({
    queryKey: ['wish-templates'],
    queryFn: async () => {
      const res = await apiClient.get<ApiResponse<WishTemplateDTO[]>>('/templates');
      return res.data.data ?? [];
    },
  });

  const saveMutation = useMutation({
    mutationFn: async () => {
      if (editingId) {
        return apiClient.patch(`/templates/${editingId}`, { name, content, isDefault });
      }
      return apiClient.post('/templates', { name, content, isDefault });
    },
    onSuccess: () => {
      setEditingId(null);
      setName('');
      setContent('');
      setIsDefault(false);
      setPreviewText(null);
      setError(null);
      void queryClient.invalidateQueries({ queryKey: ['wish-templates'] });
    },
    onError: () => setError('Failed to save template. Check name and content.'),
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => apiClient.delete(`/templates/${id}`),
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: ['wish-templates'] }),
  });

  const setDefaultMutation = useMutation({
    mutationFn: (id: string) => apiClient.patch(`/templates/${id}`, { isDefault: true }),
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: ['wish-templates'] }),
  });

  const handlePreview = async () => {
    if (!content.trim()) return;
    const res = await apiClient.post<ApiResponse<{ renderedMessage: string }>>('/templates/preview', {
      content,
    });
    setPreviewText(res.data.data?.renderedMessage ?? '');
  };

  const startEdit = (t: WishTemplateDTO) => {
    setEditingId(t.id);
    setName(t.name);
    setContent(t.content);
    setIsDefault(t.isDefault);
    setPreviewText(null);
  };

  const insertVariable = (v: string) => {
    setContent((prev) => (prev ? `${prev} ${v}` : v));
  };

  return (
    <div className="max-w-5xl mx-auto space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Wish Templates</h1>
        <p className="text-sm text-slate-500 dark:text-slate-400">
          Create personalized birthday wish templates. (Approved Meta WhatsApp Business templates are
          managed separately in WhatsApp Integration.)
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-semibold">
              {editingId ? 'Edit Template' : 'Create Template'}
            </h2>
            {editingId && (
              <button
                type="button"
                onClick={() => {
                  setEditingId(null);
                  setName('');
                  setContent('');
                  setIsDefault(false);
                  setPreviewText(null);
                }}
                className="text-xs text-slate-500 hover:underline"
              >
                Cancel edit
              </button>
            )}
          </div>

          {error && <p className="text-sm text-red-600">{error}</p>}

          <div>
            <label className="block text-sm font-medium mb-1">Template Name</label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Best Friend Birthday"
              className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
            />
          </div>

          <div>
            <label className="block text-sm font-medium mb-1">Message Content</label>
            <textarea
              rows={4}
              value={content}
              onChange={(e) => setContent(e.target.value)}
              placeholder="Happy Birthday {{firstName}}! ..."
              className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
            />
            <div className="mt-2 flex flex-wrap gap-1.5">
              {TEMPLATE_VARIABLES.map((v) => (
                <button
                  key={v}
                  type="button"
                  onClick={() => insertVariable(v)}
                  className="rounded-md border border-slate-200 bg-slate-50 px-2 py-1 text-xs font-mono hover:bg-indigo-50 hover:border-indigo-300 dark:border-slate-700 dark:bg-slate-800"
                >
                  {v}
                </button>
              ))}
            </div>
          </div>

          <label className="flex items-center gap-2 text-sm cursor-pointer">
            <input
              type="checkbox"
              checked={isDefault}
              onChange={(e) => setIsDefault(e.target.checked)}
              className="h-4 w-4 rounded border-slate-300 text-indigo-600"
            />
            Set as default wish template
          </label>

          {previewText !== null && (
            <div className="rounded-lg border border-indigo-200 bg-indigo-50/70 p-3 text-sm dark:border-indigo-900/50 dark:bg-indigo-950/30">
              <div className="text-xs font-medium text-indigo-600 mb-1">Sample Preview</div>
              <p>{previewText}</p>
            </div>
          )}

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => saveMutation.mutate()}
              disabled={saveMutation.isPending || !name.trim() || !content.trim()}
              className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700 disabled:opacity-60"
            >
              <Plus className="h-4 w-4" />
              {saveMutation.isPending
                ? 'Saving...'
                : editingId
                  ? 'Update Template'
                  : 'Save Template'}
            </button>
            <button
              type="button"
              onClick={handlePreview}
              disabled={!content.trim()}
              className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium dark:border-slate-700 disabled:opacity-50"
            >
              Preview
            </button>
          </div>
        </div>

        <div className="space-y-3">
          {isLoading ? (
            <div className="p-8 text-center text-sm text-slate-500">Loading templates...</div>
          ) : templates.length === 0 ? (
            <div className="rounded-xl border border-slate-200 bg-white p-10 text-center dark:border-slate-800 dark:bg-slate-900">
              <FileText className="h-8 w-8 text-slate-300 mx-auto mb-2" />
              <p className="text-sm text-slate-500">No templates yet.</p>
            </div>
          ) : (
            templates.map((t) => (
              <div
                key={t.id}
                className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900 space-y-2"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <h3 className="font-medium text-sm">{t.name}</h3>
                    {t.isDefault && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2 py-0.5 text-xs font-medium text-amber-800 dark:bg-amber-950/60 dark:text-amber-300">
                        <Star className="h-3 w-3 fill-current" /> Default
                      </span>
                    )}
                  </div>
                  <div className="flex items-center gap-1">
                    {!t.isDefault && (
                      <button
                        type="button"
                        onClick={() => setDefaultMutation.mutate(t.id)}
                        className="p-1.5 rounded-lg text-slate-400 hover:text-amber-600"
                        title="Set as default"
                      >
                        <Star className="h-4 w-4" />
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => startEdit(t)}
                      className="p-1.5 rounded-lg text-slate-400 hover:text-indigo-600"
                      title="Edit template"
                    >
                      <Edit className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => deleteMutation.mutate(t.id)}
                      className="p-1.5 rounded-lg text-slate-400 hover:text-red-600"
                      title="Delete template"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
                <p className="text-sm text-slate-600 dark:text-slate-300 whitespace-pre-wrap">
                  {t.content}
                </p>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
