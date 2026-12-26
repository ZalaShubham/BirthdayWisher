import mongoose from 'mongoose';
import {
  contactCreateSchema,
  contactUpdateSchema,
  e164PhoneSchema,
} from '@birthdaywisher/validation';
import type {
  ConsentStatus,
  SendingMode,
} from '@birthdaywisher/constants';
import type {
  ContactDTO,
  ContactImportCommitResponse,
  ContactImportInvalidRow,
  ContactImportPreviewItem,
  ContactImportPreviewResponse,
  PaginatedResponse,
} from '@birthdaywisher/shared-types';
import { ContactModel } from '../models/Contact.model.js';
import { ContactImportJobModel } from '../models/ContactImportJob.model.js';
import { AppError } from '../utils/errors.js';

export interface ListContactsQuery {
  page: number;
  limit: number;
  search?: string;
  consentStatus?: ConsentStatus;
  sendingMode?: SendingMode;
  enabled?: boolean;
  includeDeleted?: boolean;
  birthdayMonth?: number;
  sortBy?: 'fullName' | 'birthdayMonth' | 'createdAt';
  sortOrder?: 'asc' | 'desc';
}

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function deriveFirstName(fullName: string, firstName?: string): string {
  const trimmed = firstName?.trim();
  if (trimmed) return trimmed;
  return fullName.trim().split(/\s+/)[0] || fullName.trim();
}

export async function listContacts(
  userId: string,
  query: ListContactsQuery
): Promise<PaginatedResponse<ContactDTO>> {
  const filter: Record<string, unknown> = {
    userId: new mongoose.Types.ObjectId(userId),
  };

  if (!query.includeDeleted) {
    filter.deletedAt = null;
  }
  if (query.consentStatus) {
    filter.consentStatus = query.consentStatus;
  }
  if (query.sendingMode) {
    filter.sendingMode = query.sendingMode;
  }
  if (typeof query.enabled === 'boolean') {
    filter.enabled = query.enabled;
  }
  if (query.birthdayMonth) {
    filter.birthdayMonth = query.birthdayMonth;
  }
  if (query.search) {
    const safe = escapeRegex(query.search);
    const rx = new RegExp(safe, 'i');
    filter.$or = [
      { fullName: rx },
      { firstName: rx },
      { phoneNumber: rx },
      { email: rx },
      { relationship: rx },
    ];
  }

  const sortField = query.sortBy ?? 'fullName';
  const sortDir = query.sortOrder === 'desc' ? -1 : 1;
  const sort: Record<string, 1 | -1> =
    sortField === 'birthdayMonth'
      ? { birthdayMonth: sortDir, birthdayDay: sortDir }
      : { [sortField]: sortDir };

  const skip = (query.page - 1) * query.limit;

  const [docs, total] = await Promise.all([
    ContactModel.find(filter).sort(sort).skip(skip).limit(query.limit),
    ContactModel.countDocuments(filter),
  ]);

  return {
    items: docs.map((d) => d.toDTO()),
    pagination: {
      page: query.page,
      limit: query.limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / query.limit)),
    },
  };
}

export async function createContact(userId: string, rawInput: unknown): Promise<ContactDTO> {
  const parsed = contactCreateSchema.parse(rawInput);

  const duplicate = await ContactModel.findOne({
    userId,
    phoneNumber: parsed.phoneNumber,
    deletedAt: null,
  });
  if (duplicate) {
    throw new AppError(
      409,
      'DUPLICATE_CONTACT',
      `A contact with phone number ${parsed.phoneNumber} already exists`
    );
  }

  const doc = await ContactModel.create({
    ...parsed,
    userId,
    firstName: deriveFirstName(parsed.fullName, parsed.firstName),
    email: parsed.email || undefined,
    consentTimestamp: parsed.consentStatus !== 'unknown' ? new Date() : undefined,
  });

  return doc.toDTO();
}

export async function getContactById(userId: string, contactId: string): Promise<ContactDTO> {
  if (!mongoose.isValidObjectId(contactId)) {
    throw new AppError(404, 'CONTACT_NOT_FOUND', 'Contact not found');
  }
  const doc = await ContactModel.findOne({ _id: contactId, userId });
  if (!doc) {
    throw new AppError(404, 'CONTACT_NOT_FOUND', 'Contact not found');
  }
  return doc.toDTO();
}

export async function updateContact(
  userId: string,
  contactId: string,
  rawInput: unknown
): Promise<ContactDTO> {
  if (!mongoose.isValidObjectId(contactId)) {
    throw new AppError(404, 'CONTACT_NOT_FOUND', 'Contact not found');
  }
  const parsed = contactUpdateSchema.parse(rawInput);

  const existing = await ContactModel.findOne({ _id: contactId, userId });
  if (!existing) {
    throw new AppError(404, 'CONTACT_NOT_FOUND', 'Contact not found');
  }

  if (parsed.phoneNumber && parsed.phoneNumber !== existing.phoneNumber) {
    const duplicate = await ContactModel.findOne({
      userId,
      phoneNumber: parsed.phoneNumber,
      deletedAt: null,
      _id: { $ne: existing._id },
    });
    if (duplicate) {
      throw new AppError(
        409,
        'DUPLICATE_CONTACT',
        `Another contact with phone number ${parsed.phoneNumber} already exists`
      );
    }
  }

  if (parsed.consentStatus && parsed.consentStatus !== existing.consentStatus) {
    existing.consentTimestamp = new Date();
  }

  Object.assign(existing, {
    ...parsed,
    email: parsed.email === '' ? undefined : (parsed.email ?? existing.email),
    firstName: parsed.fullName
      ? deriveFirstName(parsed.fullName, parsed.firstName ?? existing.firstName)
      : (parsed.firstName ?? existing.firstName),
  });

  await existing.save();
  return existing.toDTO();
}

export async function softDeleteContact(userId: string, contactId: string): Promise<ContactDTO> {
  if (!mongoose.isValidObjectId(contactId)) {
    throw new AppError(404, 'CONTACT_NOT_FOUND', 'Contact not found');
  }
  const doc = await ContactModel.findOneAndUpdate(
    { _id: contactId, userId, deletedAt: null },
    { $set: { deletedAt: new Date(), enabled: false } },
    { new: true }
  );
  if (!doc) {
    throw new AppError(404, 'CONTACT_NOT_FOUND', 'Contact not found');
  }
  return doc.toDTO();
}

export async function restoreContact(userId: string, contactId: string): Promise<ContactDTO> {
  if (!mongoose.isValidObjectId(contactId)) {
    throw new AppError(404, 'CONTACT_NOT_FOUND', 'Contact not found');
  }
  const existing = await ContactModel.findOne({ _id: contactId, userId, deletedAt: { $ne: null } });
  if (!existing) {
    throw new AppError(404, 'CONTACT_NOT_FOUND', 'Deleted contact not found');
  }

  const activeDup = await ContactModel.findOne({
    userId,
    phoneNumber: existing.phoneNumber,
    deletedAt: null,
  });
  if (activeDup) {
    throw new AppError(
      409,
      'DUPLICATE_CONTACT',
      `Cannot restore: active contact with ${existing.phoneNumber} already exists`
    );
  }

  existing.deletedAt = null;
  existing.enabled = true;
  await existing.save();
  return existing.toDTO();
}

export async function bulkUpdateContacts(
  userId: string,
  input: {
    contactIds: string[];
    enabled?: boolean;
    consentStatus?: ConsentStatus;
    sendingMode?: SendingMode;
  }
): Promise<{ updatedCount: number }> {
  const validIds = input.contactIds.filter((id) => mongoose.isValidObjectId(id));
  if (validIds.length === 0) {
    throw new AppError(400, 'INVALID_IDS', 'No valid contact IDs provided');
  }

  const updateFields: Record<string, unknown> = {};
  if (typeof input.enabled === 'boolean') updateFields.enabled = input.enabled;
  if (input.consentStatus) {
    updateFields.consentStatus = input.consentStatus;
    updateFields.consentTimestamp = new Date();
  }
  if (input.sendingMode) updateFields.sendingMode = input.sendingMode;

  const result = await ContactModel.updateMany(
    { _id: { $in: validIds }, userId, deletedAt: null },
    { $set: updateFields }
  );

  return { updatedCount: result.modifiedCount };
}

export async function exportContactsCsv(userId: string): Promise<string> {
  const contacts = await ContactModel.find({ userId, deletedAt: null }).sort({ fullName: 1 }).lean();

  const header = [
    'fullName',
    'firstName',
    'phoneNumber',
    'email',
    'birthdayDay',
    'birthdayMonth',
    'birthYear',
    'relationship',
    'consentStatus',
    'sendingMode',
    'enabled',
  ].join(',');

  const escapeCsv = (val: unknown): string => {
    const str = val === undefined || val === null ? '' : String(val);
    if (str.includes(',') || str.includes('"') || str.includes('\n')) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };

  const rows = contacts.map((c) =>
    [
      c.fullName,
      c.firstName,
      c.phoneNumber,
      c.email ?? '',
      c.birthdayDay,
      c.birthdayMonth,
      c.birthYear ?? '',
      c.relationship ?? '',
      c.consentStatus,
      c.sendingMode,
      c.enabled,
    ]
      .map(escapeCsv)
      .join(',')
  );

  return [header, ...rows].join('\n');
}

interface ImportMapping {
  fullName: string;
  firstName?: string;
  phoneNumber: string;
  email?: string;
  birthdayDay: string;
  birthdayMonth: string;
  birthYear?: string;
  relationship?: string;
  notes?: string;
}

function normalizePhone(raw: string): string {
  return raw.replace(/[\s\-()]/g, '').trim();
}

export async function previewContactImport(
  userId: string,
  rows: Record<string, unknown>[],
  mapping: ImportMapping
): Promise<ContactImportPreviewResponse> {
  const existingPhones = new Set(
    (await ContactModel.find({ userId, deletedAt: null }).select('phoneNumber').lean()).map(
      (c) => c.phoneNumber
    )
  );
  const seenInFile = new Set<string>();

  const validRows: ContactImportPreviewItem[] = [];
  const duplicateRows: Array<ContactImportPreviewItem & { reason: string }> = [];
  const invalidRows: ContactImportInvalidRow[] = [];

  rows.forEach((row, index) => {
    const rowNumber = index + 1;
    const rawFullName = String(row[mapping.fullName] ?? '').trim();
    const rawPhone = normalizePhone(String(row[mapping.phoneNumber] ?? ''));
    const rawDay = Number(row[mapping.birthdayDay]);
    const rawMonth = Number(row[mapping.birthdayMonth]);
    const rawYearVal = mapping.birthYear ? row[mapping.birthYear] : undefined;
    const birthYear =
      rawYearVal !== undefined && rawYearVal !== null && String(rawYearVal).trim() !== ''
        ? Number(rawYearVal)
        : undefined;

    if (!rawFullName) {
      invalidRows.push({ rowNumber, reason: 'Missing full name', raw: row });
      return;
    }

    const phoneCheck = e164PhoneSchema.safeParse(rawPhone);
    if (!phoneCheck.success) {
      invalidRows.push({
        rowNumber,
        reason: 'Phone number must be in E.164 format (e.g. +919876543210)',
        raw: row,
      });
      return;
    }

    const candidateCheck = contactCreateSchema.safeParse({
      fullName: rawFullName,
      firstName: mapping.firstName ? String(row[mapping.firstName] ?? '').trim() || undefined : undefined,
      phoneNumber: phoneCheck.data,
      email: mapping.email ? String(row[mapping.email] ?? '').trim() : undefined,
      birthdayDay: rawDay,
      birthdayMonth: rawMonth,
      birthYear: birthYear ?? null,
      relationship: mapping.relationship ? String(row[mapping.relationship] ?? '').trim() : undefined,
      notes: mapping.notes ? String(row[mapping.notes] ?? '').trim() : undefined,
    });

    if (!candidateCheck.success) {
      invalidRows.push({
        rowNumber,
        reason: candidateCheck.error.issues[0]?.message ?? 'Invalid contact fields',
        raw: row,
      });
      return;
    }

    const item: ContactImportPreviewItem = {
      rowNumber,
      fullName: candidateCheck.data.fullName,
      firstName: deriveFirstName(candidateCheck.data.fullName, candidateCheck.data.firstName),
      phoneNumber: candidateCheck.data.phoneNumber,
      email: candidateCheck.data.email || undefined,
      birthdayDay: candidateCheck.data.birthdayDay,
      birthdayMonth: candidateCheck.data.birthdayMonth,
      birthYear: candidateCheck.data.birthYear ?? undefined,
      relationship: candidateCheck.data.relationship || undefined,
      notes: candidateCheck.data.notes || undefined,
    };

    if (existingPhones.has(item.phoneNumber)) {
      duplicateRows.push({ ...item, reason: 'Already exists in your contacts' });
      return;
    }
    if (seenInFile.has(item.phoneNumber)) {
      duplicateRows.push({ ...item, reason: 'Duplicate phone number within import file' });
      return;
    }

    seenInFile.add(item.phoneNumber);
    validRows.push(item);
  });

  return {
    totalRows: rows.length,
    validRows,
    duplicateRows,
    invalidRows,
  };
}

export async function commitContactImport(
  userId: string,
  input: {
    source: 'csv' | 'android';
    fileName?: string;
    rows: Record<string, unknown>[];
    mapping: ImportMapping;
  }
): Promise<ContactImportCommitResponse> {
  const preview = await previewContactImport(userId, input.rows, input.mapping);

  if (preview.validRows.length > 0) {
    await ContactModel.insertMany(
      preview.validRows.map((row) => ({
        userId,
        fullName: row.fullName,
        firstName: row.firstName,
        phoneNumber: row.phoneNumber,
        email: row.email,
        birthdayDay: row.birthdayDay,
        birthdayMonth: row.birthdayMonth,
        birthYear: row.birthYear ?? null,
        relationship: row.relationship,
        notes: row.notes,
        consentStatus: 'unknown',
        sendingMode: 'manual_reminder',
        enabled: true,
      }))
    );
  }

  const job = await ContactImportJobModel.create({
    userId,
    source: input.source,
    fileName: input.fileName,
    totalRows: preview.totalRows,
    importedCount: preview.validRows.length,
    skippedDuplicateCount: preview.duplicateRows.length,
    invalidCount: preview.invalidRows.length,
    invalidRows: preview.invalidRows.slice(0, 100).map((r) => ({
      rowNumber: r.rowNumber,
      reason: r.reason,
    })),
    status: 'completed',
  });

  return {
    jobId: job._id.toString(),
    totalRows: preview.totalRows,
    importedCount: preview.validRows.length,
    skippedDuplicateCount: preview.duplicateRows.length,
    invalidCount: preview.invalidRows.length,
    invalidRows: preview.invalidRows,
  };
}
