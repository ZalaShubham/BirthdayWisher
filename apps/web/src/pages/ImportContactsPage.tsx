import { useState } from 'react';
import { Link } from 'react-router-dom';
import { CheckCircle2, Upload } from 'lucide-react';
import type {
  ApiResponse,
  ContactImportCommitResponse,
  ContactImportPreviewResponse,
} from '@birthdaywisher/shared-types';
import { apiClient } from '../lib/api.ts';

function parseCsvLine(line: string): string[] {
  const result: string[] = [];
  let current = '';
  let inQuotes = false;

  for (let i = 0; i < line.length; i++) {
    const ch = line[i]!;
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === ',' && !inQuotes) {
      result.push(current.trim());
      current = '';
    } else {
      current += ch;
    }
  }
  result.push(current.trim());
  return result;
}

function parseCsv(text: string): { headers: string[]; rows: Record<string, string>[] } {
  const lines = text
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  if (lines.length < 2) return { headers: [], rows: [] };

  const headers = parseCsvLine(lines[0]!);
  const rows = lines.slice(1).map((line) => {
    const values = parseCsvLine(line);
    const obj: Record<string, string> = {};
    headers.forEach((h, idx) => {
      obj[h] = values[idx] ?? '';
    });
    return obj;
  });
  return { headers, rows };
}

export function ImportContactsPage() {
  const [fileName, setFileName] = useState('');
  const [headers, setHeaders] = useState<string[]>([]);
  const [rows, setRows] = useState<Record<string, string>[]>([]);
  const [mapping, setMapping] = useState({
    fullName: '',
    phoneNumber: '',
    birthdayDay: '',
    birthdayMonth: '',
    birthYear: '',
    email: '',
    relationship: '',
  });
  const [preview, setPreview] = useState<ContactImportPreviewResponse | null>(null);
  const [commitResult, setCommitResult] = useState<ContactImportCommitResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const handleFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError(null);
    setPreview(null);
    setCommitResult(null);
    setFileName(file.name);

    const text = await file.text();
    const parsed = parseCsv(text);
    if (parsed.headers.length === 0 || parsed.rows.length === 0) {
      setError('CSV must include a header row and at least one data row.');
      return;
    }

    setHeaders(parsed.headers);
    setRows(parsed.rows);

    const findHeader = (candidates: string[]) =>
      parsed.headers.find((h) => candidates.includes(h.toLowerCase())) ?? '';

    setMapping({
      fullName: findHeader(['fullname', 'full_name', 'name']) || parsed.headers[0] || '',
      phoneNumber: findHeader(['phonenumber', 'phone_number', 'phone', 'mobile']),
      birthdayDay: findHeader(['birthdayday', 'birthday_day', 'day']),
      birthdayMonth: findHeader(['birthdaymonth', 'birthday_month', 'month']),
      birthYear: findHeader(['birthyear', 'birth_year', 'year']),
      email: findHeader(['email']),
      relationship: findHeader(['relationship']),
    });
  };

  const handlePreview = async () => {
    setError(null);
    setLoading(true);
    try {
      const res = await apiClient.post<ApiResponse<ContactImportPreviewResponse>>(
        '/contacts/import/preview',
        { source: 'csv', fileName, rows, mapping }
      );
      setPreview(res.data.data!);
    } catch {
      setError('Preview failed. Ensure required columns are mapped.');
    } finally {
      setLoading(false);
    }
  };

  const handleCommit = async () => {
    setError(null);
    setLoading(true);
    try {
      const res = await apiClient.post<ApiResponse<ContactImportCommitResponse>>(
        '/contacts/import/commit',
        { source: 'csv', fileName, rows, mapping }
      );
      setCommitResult(res.data.data!);
    } catch {
      setError('Import failed.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Import Contacts (CSV)</h1>
        <p className="text-sm text-slate-500 dark:text-slate-400">
          Upload a CSV file, map columns, preview duplicates & invalid rows, then import.
        </p>
      </div>

      {error && (
        <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
        </div>
      )}

      <div className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900 space-y-4">
        <label className="flex flex-col items-center justify-center rounded-xl border-2 border-dashed border-slate-300 p-8 cursor-pointer hover:border-indigo-500 dark:border-slate-700">
          <Upload className="h-8 w-8 text-slate-400 mb-2" />
          <span className="text-sm font-medium">
            {fileName ? `Selected: ${fileName} (${rows.length} rows)` : 'Choose a CSV file'}
          </span>
          <input type="file" accept=".csv,text/csv" onChange={handleFile} className="hidden" />
        </label>

        {headers.length > 0 && !commitResult && (
          <div className="space-y-4 pt-2">
            <h2 className="text-base font-semibold">Column Mapping</h2>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              {(
                [
                  ['fullName', 'Full Name *'],
                  ['phoneNumber', 'Phone (E.164) *'],
                  ['birthdayDay', 'Birth Day *'],
                  ['birthdayMonth', 'Birth Month *'],
                  ['birthYear', 'Birth Year'],
                  ['email', 'Email'],
                  ['relationship', 'Relationship'],
                ] as const
              ).map(([field, label]) => (
                <div key={field}>
                  <label className="block text-xs font-medium mb-1">{label}</label>
                  <select
                    value={mapping[field]}
                    onChange={(e) => setMapping((m) => ({ ...m, [field]: e.target.value }))}
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
                  >
                    <option value="">-- Not mapped --</option>
                    {headers.map((h) => (
                      <option key={h} value={h}>
                        {h}
                      </option>
                    ))}
                  </select>
                </div>
              ))}
            </div>

            <button
              type="button"
              onClick={handlePreview}
              disabled={loading}
              className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800 dark:bg-indigo-600"
            >
              {loading ? 'Validating...' : 'Preview Import'}
            </button>
          </div>
        )}
      </div>

      {preview && !commitResult && (
        <div className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900 space-y-4">
          <h2 className="text-base font-semibold">Import Preview</h2>
          <div className="grid grid-cols-3 gap-4 text-center">
            <div className="rounded-lg bg-emerald-50 p-3 dark:bg-emerald-950/40">
              <div className="text-2xl font-semibold text-emerald-700 dark:text-emerald-300">
                {preview.validRows.length}
              </div>
              <div className="text-xs text-emerald-600">Ready to Import</div>
            </div>
            <div className="rounded-lg bg-amber-50 p-3 dark:bg-amber-950/40">
              <div className="text-2xl font-semibold text-amber-700 dark:text-amber-300">
                {preview.duplicateRows.length}
              </div>
              <div className="text-xs text-amber-600">Duplicates Skipped</div>
            </div>
            <div className="rounded-lg bg-red-50 p-3 dark:bg-red-950/40">
              <div className="text-2xl font-semibold text-red-700 dark:text-red-300">
                {preview.invalidRows.length}
              </div>
              <div className="text-xs text-red-600">Invalid Rows</div>
            </div>
          </div>

          {preview.invalidRows.length > 0 && (
            <div className="text-xs text-red-600 space-y-1 max-h-36 overflow-y-auto">
              {preview.invalidRows.map((r) => (
                <div key={r.rowNumber}>
                  Row {r.rowNumber}: {r.reason}
                </div>
              ))}
            </div>
          )}

          <button
            type="button"
            onClick={handleCommit}
            disabled={loading || preview.validRows.length === 0}
            className="rounded-lg bg-indigo-600 px-5 py-2 text-sm font-medium text-white hover:bg-indigo-700 disabled:opacity-60"
          >
            {loading ? 'Importing...' : `Import ${preview.validRows.length} Contacts`}
          </button>
        </div>
      )}

      {commitResult && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-6 dark:border-emerald-900/50 dark:bg-emerald-950/40 space-y-3">
          <div className="flex items-center gap-2 text-emerald-700 dark:text-emerald-300 font-semibold">
            <CheckCircle2 className="h-5 w-5" />
            Import Complete
          </div>
          <p className="text-sm">
            Imported {commitResult.importedCount} contacts. Skipped{' '}
            {commitResult.skippedDuplicateCount} duplicates and {commitResult.invalidCount} invalid
            rows.
          </p>
          <Link
            to="/contacts"
            className="inline-block rounded-lg bg-emerald-700 px-4 py-2 text-sm font-medium text-white"
          >
            View Contacts
          </Link>
        </div>
      )}
    </div>
  );
}
