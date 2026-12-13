import {
  AlertTriangle,
  Briefcase,
  CalendarDays,
  CheckCircle2,
  Clock,
  GraduationCap,
  Megaphone,
  Users,
  XCircle,
} from 'lucide-react';
import { CATEGORY_META, type NoticeCategory, type NoticeStatus } from '../types';

export function CategoryIcon({
  category,
  size = 'md',
}: {
  category: NoticeCategory;
  size?: 'sm' | 'md' | 'lg';
}) {
  const meta = CATEGORY_META[category] ?? CATEGORY_META.general;
  const boxClass =
    size === 'sm'
      ? 'w-9 h-9 rounded-xl'
      : size === 'lg'
        ? 'w-12 h-12 rounded-2xl'
        : 'w-11 h-11 rounded-xl';
  const iconClass = size === 'sm' ? 'w-4 h-4' : size === 'lg' ? 'w-6 h-6' : 'w-5 h-5';

  const Icon =
    category === 'event'
      ? CalendarDays
      : category === 'urgent'
        ? AlertTriangle
        : category === 'education'
          ? GraduationCap
          : category === 'business'
            ? Briefcase
            : category === 'community'
              ? Users
              : Megaphone;

  return (
    <div
      className={`${boxClass} ${meta.iconBg} ${meta.iconColor} flex items-center justify-center shrink-0`}
      aria-hidden="true"
    >
      <Icon className={iconClass} />
    </div>
  );
}

export function StatusIndicator({ status }: { status: NoticeStatus }) {
  if (status === 'approved') {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700">
        <CheckCircle2 className="w-4 h-4 shrink-0" />
        منتشر شده
      </span>
    );
  }
  if (status === 'rejected') {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-rose-700">
        <XCircle className="w-4 h-4 shrink-0" />
        نیاز به اصلاح
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-amber-700">
      <Clock className="w-4 h-4 shrink-0" />
      در انتظار تایید
    </span>
  );
}
