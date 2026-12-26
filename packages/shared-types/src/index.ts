import type {
  ConsentStatus,
  LeapYearFallback,
  MessageStatus,
  SendingMode,
  UserRole,
  UserStatus,
  WhatsAppAccountType,
} from '@birthdaywisher/constants';

export interface ApiResponse<T = unknown> {
  success: boolean;
  message?: string;
  data?: T;
  error?: {
    code: string;
    message: string;
    details?: unknown;
  };
}

export interface PaginationMeta {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export interface PaginatedResponse<T> {
  items: T[];
  pagination: PaginationMeta;
}

export interface UserDTO {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  status: UserStatus;
  timezone: string;
  defaultSendTime: string;
  leapYearFallback: LeapYearFallback;
  globalAutomationPaused: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface AuthTokensDTO {
  accessToken: string;
  refreshToken: string;
  expiresIn: string;
}

export interface AuthResponseDTO {
  user: UserDTO;
  tokens: AuthTokensDTO;
}

export interface SessionDTO {
  id: string;
  familyId: string;
  userAgent?: string;
  ipAddress?: string;
  createdAt: string;
  expiresAt: string;
  isCurrent?: boolean;
}

export interface ContactDTO {
  id: string;
  userId: string;
  fullName: string;
  firstName: string;
  phoneNumber: string;
  email?: string;
  birthdayDay: number;
  birthdayMonth: number;
  birthYear?: number;
  relationship?: string;
  notes?: string;
  consentStatus: ConsentStatus;
  consentSource?: string;
  consentTimestamp?: string;
  preferredTemplateId?: string;
  sendingMode: SendingMode;
  whatsappAccountId?: string;
  customSendTime?: string;
  enabled: boolean;
  deletedAt?: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface WishTemplateDTO {
  id: string;
  userId: string;
  name: string;
  content: string;
  isDefault: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface WhatsAppAccountDTO {
  id: string;
  userId: string;
  accountType: WhatsAppAccountType;
  displayName: string;
  phoneNumber?: string;
  phoneNumberId?: string;
  wabaId?: string;
  isConnected: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface ScheduledMessageDTO {
  id: string;
  userId: string;
  contactId: string;
  whatsappAccountType: WhatsAppAccountType;
  sendingMode: SendingMode;
  status: MessageStatus;
  scheduledFor: string;
  birthdayYear: number;
  idempotencyKey: string;
  renderedMessage: string;
  prefilledLink?: string;
  providerMessageId?: string;
  failureReason?: string;
  createdAt: string;
  updatedAt: string;
}

export interface ContactImportPreviewItem {
  rowNumber: number;
  fullName: string;
  firstName: string;
  phoneNumber: string;
  email?: string;
  birthdayDay: number;
  birthdayMonth: number;
  birthYear?: number;
  relationship?: string;
  notes?: string;
}

export interface ContactImportInvalidRow {
  rowNumber: number;
  reason: string;
  raw?: Record<string, unknown>;
}

export interface ContactImportPreviewResponse {
  totalRows: number;
  validRows: ContactImportPreviewItem[];
  duplicateRows: Array<ContactImportPreviewItem & { reason: string }>;
  invalidRows: ContactImportInvalidRow[];
}

export interface ContactImportCommitResponse {
  jobId: string;
  totalRows: number;
  importedCount: number;
  skippedDuplicateCount: number;
  invalidCount: number;
  invalidRows: ContactImportInvalidRow[];
}

export interface BirthdayOccurrenceDTO {
  contact: ContactDTO;
  effectiveMonth: number;
  effectiveDay: number;
  targetYear: number;
  daysUntil: number;
  turningAge: number | null;
  effectiveSendTime: string;
}

export interface BirthdayOverviewDTO {
  timezone: string;
  localDate: string;
  today: BirthdayOccurrenceDTO[];
  tomorrow: BirthdayOccurrenceDTO[];
  upcoming: BirthdayOccurrenceDTO[];
}

export interface BirthdayCalendarDTO {
  year: number;
  month: number;
  timezone: string;
  occurrences: BirthdayOccurrenceDTO[];
}

export interface HealthCheckResponse {
  status: 'ok' | 'degraded' | 'error';
  service: string;
  version: string;
  timestamp: string;
  uptimeSeconds: number;
  dependencies: {
    mongodb: 'connected' | 'disconnected' | 'not_configured';
    redis: 'connected' | 'disconnected' | 'not_configured';
  };
}
