import type { Timestamp } from 'firebase/firestore';

const persianDateFormatter = new Intl.DateTimeFormat('fa-IR', {
  year: 'numeric',
  month: 'long',
  day: 'numeric',
});

const persianDateTimeFormatter = new Intl.DateTimeFormat('fa-IR', {
  year: 'numeric',
  month: 'short',
  day: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
});

export function formatPersianDate(ts?: Timestamp | null): string {
  if (!ts || typeof ts.toDate !== 'function') return 'هم‌اکنون';
  return persianDateFormatter.format(ts.toDate());
}

export function formatPersianDateTime(ts?: Timestamp | null): string {
  if (!ts || typeof ts.toDate !== 'function') return 'هم‌اکنون';
  return persianDateTimeFormatter.format(ts.toDate());
}

export function getSafeHref(value: string): string | null {
  const trimmed = value.trim();
  if (!trimmed) return null;

  if (/^https?:\/\//i.test(trimmed)) {
    return trimmed;
  }
  if (/^mailto:[^\s@]+@[^\s@]+\.[^\s@]+$/i.test(trimmed)) {
    return trimmed;
  }
  if (/^tel:[+0-9\-\s()]{5,20}$/i.test(trimmed)) {
    return trimmed.replace(/\s+/g, '');
  }
  if (/^09\d{9}$/.test(trimmed) || /^\+989\d{9}$/.test(trimmed)) {
    return `tel:${trimmed}`;
  }
  return null;
}

export function generateNoticeId(): string {
  const chars = 'abcdefghjkmnpqrstuvwxyz23456789';
  let suffix = '';
  const randomValues = new Uint32Array(8);
  if (typeof crypto !== 'undefined' && crypto.getRandomValues) {
    crypto.getRandomValues(randomValues);
    for (let i = 0; i < 8; i++) {
      suffix += chars[randomValues[i] % chars.length];
    }
  } else {
    for (let i = 0; i < 8; i++) {
      suffix += chars[Math.floor(Math.random() * chars.length)];
    }
  }
  return `ntc_${suffix}`;
}
