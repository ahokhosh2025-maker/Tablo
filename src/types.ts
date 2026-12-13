import type { Timestamp } from 'firebase/firestore';

export type NoticeCategory =
  | 'general'
  | 'event'
  | 'urgent'
  | 'education'
  | 'business'
  | 'community';

export type NoticeStatus = 'pending' | 'approved' | 'rejected';

export type UserRole = 'user' | 'admin';
export type AdminRole = 'super_admin' | 'admin';

export interface UserProfile {
  uid: string;
  displayName: string;
  organization: string;
  phone: string;
  bio: string;
  email: string;
  role: UserRole;
  createdAt: Timestamp;
  updatedAt: Timestamp;
}

export interface AdminRecord {
  uid: string;
  email: string;
  role: AdminRole;
  addedBy: string;
  createdAt: Timestamp;
}

export interface Notice {
  id: string;
  title: string;
  summary: string;
  body: string;
  category: NoticeCategory;
  location: string;
  eventDate: string;
  contactInfo: string;
  hasImage: boolean;
  authorId: string;
  authorName: string;
  authorOrg: string;
  status: NoticeStatus;
  adminNote: string;
  isPinned: boolean;
  createdAt: Timestamp;
  updatedAt: Timestamp;
}

export interface NoticeMedia {
  id: string;
  noticeId: string;
  authorId: string;
  dataUrl: string;
  createdAt: Timestamp;
  updatedAt: Timestamp;
}

export interface NoticeFormInput {
  title: string;
  summary: string;
  body: string;
  category: NoticeCategory;
  location: string;
  eventDate: string;
  contactInfo: string;
  imageDataUrl?: string | null;
  removeExistingImage?: boolean;
}

// Synchronized verbatim with firebase-blueprint.json
export const FIELD_LIMITS = {
  idPattern: /^[a-zA-Z0-9_-]+$/,
  displayNameMin: 2,
  displayNameMax: 80,
  organizationMax: 100,
  phoneMax: 40,
  bioMax: 240,
  titleMin: 2,
  titleMax: 140,
  summaryMin: 2,
  summaryMax: 280,
  bodyMin: 2,
  bodyMax: 4000,
  locationMax: 160,
  eventDateMax: 80,
  contactInfoMax: 160,
  adminNoteMax: 400,
  imageDataMax: 600000,
} as const;

export const PRIMARY_ADMIN_EMAIL = 'ahokhosh@gmail.com';
export const BOOTSTRAPPED_ADMIN_EMAILS = [
  'ahokhosh@gmail.com',
  'setineahokhosh@gmail.com',
] as const;

export function isBootstrappedAdminEmail(email?: string | null): boolean {
  if (!email) return false;
  const normalized = email.trim().toLowerCase();
  return BOOTSTRAPPED_ADMIN_EMAILS.some((e) => e === normalized);
}

export const CATEGORY_META: Record<
  NoticeCategory,
  {
    label: string;
    shortLabel: string;
    iconBg: string;
    iconColor: string;
    accentText: string;
  }
> = {
  general: {
    label: 'اطلاعیه عمومی',
    shortLabel: 'عمومی',
    iconBg: 'bg-indigo-50',
    iconColor: 'text-indigo-600',
    accentText: 'text-indigo-700',
  },
  event: {
    label: 'رویداد و همایش',
    shortLabel: 'رویداد',
    iconBg: 'bg-violet-50',
    iconColor: 'text-violet-600',
    accentText: 'text-violet-700',
  },
  urgent: {
    label: 'فوری و مهم',
    shortLabel: 'فوری',
    iconBg: 'bg-rose-50',
    iconColor: 'text-rose-600',
    accentText: 'text-rose-700',
  },
  education: {
    label: 'آموزشی و علمی',
    shortLabel: 'آموزشی',
    iconBg: 'bg-sky-50',
    iconColor: 'text-sky-600',
    accentText: 'text-sky-700',
  },
  business: {
    label: 'کسب‌وکار و خدمات',
    shortLabel: 'خدمات',
    iconBg: 'bg-teal-50',
    iconColor: 'text-teal-600',
    accentText: 'text-teal-700',
  },
  community: {
    label: 'محله و انجمن',
    shortLabel: 'انجمن',
    iconBg: 'bg-amber-50',
    iconColor: 'text-amber-600',
    accentText: 'text-amber-700',
  },
};
