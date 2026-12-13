import type { User as FirebaseUser } from 'firebase/auth';
import { sendEmailVerification } from 'firebase/auth';
import {
  Building2,
  CheckCircle2,
  FileText,
  Info,
  LogOut,
  Mail,
  Pencil,
  Phone,
  Plus,
  QrCode,
  Save,
  ShieldCheck,
  Trash2,
  User,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { removeNotice, updateUserProfile } from '../services/noticeService';
import {
  CATEGORY_META,
  FIELD_LIMITS,
  type Notice,
  type NoticeStatus,
  type UserProfile,
} from '../types';
import { formatPersianDate } from '../utils/formatters';
import { CategoryIcon, StatusIndicator } from './CategoryIcon';

interface ProfilePageViewProps {
  firebaseUser: FirebaseUser;
  profile: UserProfile;
  isAdmin: boolean;
  notices: Notice[];
  loadingNotices: boolean;
  onProfileUpdated: (updated: UserProfile) => void;
  onCreateNew: () => void;
  onOpenNotice: (notice: Notice) => void;
  onOpenQr: (notice: Notice) => void;
  onEditNotice: (notice: Notice) => void;
  onReloadNotices: () => Promise<void>;
  onLogout: () => Promise<void>;
}

export function ProfilePageView({
  firebaseUser,
  profile,
  isAdmin,
  notices,
  loadingNotices,
  onProfileUpdated,
  onCreateNew,
  onOpenNotice,
  onOpenQr,
  onEditNotice,
  onReloadNotices,
  onLogout,
}: ProfilePageViewProps) {
  const [displayName, setDisplayName] = useState(profile.displayName);
  const [organization, setOrganization] = useState(profile.organization);
  const [phone, setPhone] = useState(profile.phone);
  const [bio, setBio] = useState(profile.bio);
  const [savingProfile, setSavingProfile] = useState(false);
  const [profileSavedMsg, setProfileSavedMsg] = useState<string | null>(null);
  const [profileError, setProfileError] = useState<string | null>(null);
  const [verificationSent, setVerificationSent] = useState(false);

  const [filter, setFilter] = useState<'all' | NoticeStatus>('all');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  useEffect(() => {
    setDisplayName(profile.displayName);
    setOrganization(profile.organization);
    setPhone(profile.phone);
    setBio(profile.bio);
  }, [profile]);

  async function handleSaveProfile(e: React.FormEvent) {
    e.preventDefault();
    setProfileError(null);
    setProfileSavedMsg(null);

    const cleanName = displayName.trim();
    if (
      cleanName.length < FIELD_LIMITS.displayNameMin ||
      cleanName.length > FIELD_LIMITS.displayNameMax
    ) {
      setProfileError(
        `نام نمایشی باید بین ${FIELD_LIMITS.displayNameMin} تا ${FIELD_LIMITS.displayNameMax} کاراکتر باشد.`
      );
      return;
    }

    setSavingProfile(true);
    try {
      await updateUserProfile(
        profile.uid,
        cleanName,
        organization.trim(),
        phone.trim(),
        bio.trim(),
        profile.role
      );
      onProfileUpdated({
        ...profile,
        displayName: cleanName,
        organization: organization.trim(),
        phone: phone.trim(),
        bio: bio.trim(),
      });
      setProfileSavedMsg('تغییرات پروفایل با موفقیت ذخیره شد.');
      setTimeout(() => setProfileSavedMsg(null), 3000);
    } catch {
      setProfileError('خطا در ذخیره اطلاعات پروفایل.');
    } finally {
      setSavingProfile(false);
    }
  }

  async function handleResendVerification() {
    try {
      await sendEmailVerification(firebaseUser);
      setVerificationSent(true);
    } catch {
      // Ignore rate-limit silently
    }
  }

  async function handleDeleteNotice(notice: Notice) {
    setDeletingId(notice.id);
    try {
      await removeNotice(notice.id, notice.hasImage);
      setConfirmDeleteId(null);
      await onReloadNotices();
    } finally {
      setDeletingId(null);
    }
  }

  const filteredNotices =
    filter === 'all' ? notices : notices.filter((n) => n.status === filter);

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-5 sm:py-8 space-y-8">
      {/* Top Profile Header */}
      <div className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-4 min-w-0">
          <div className="w-14 h-14 rounded-2xl bg-indigo-600 text-white flex items-center justify-center text-xl font-extrabold shrink-0">
            {profile.displayName.slice(0, 1)}
          </div>
          <div className="min-w-0 space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-lg sm:text-xl font-extrabold text-slate-900 truncate">
                {profile.displayName}
              </h1>
              {isAdmin && (
                <span className="inline-flex items-center gap-1 text-xs font-semibold text-indigo-700">
                  <ShieldCheck className="w-4 h-4" />
                  {profile.email.toLowerCase() === 'ahokhosh@gmail.com'
                    ? 'مدیر اصلی سامانه'
                    : 'مدیر سامانه'}
                </span>
              )}
            </div>
            <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
              <span dir="ltr" className="font-mono-code truncate">
                {profile.email}
              </span>
              {profile.organization && (
                <>
                  <span aria-hidden="true">·</span>
                  <span>{profile.organization}</span>
                </>
              )}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {!firebaseUser.emailVerified && !verificationSent && (
            <button
              type="button"
              onClick={handleResendVerification}
              className="min-h-[44px] px-3.5 py-2 rounded-xl bg-amber-50 hover:bg-amber-100 text-amber-800 text-xs font-semibold transition-colors"
            >
              ارسال ایمیل تایید
            </button>
          )}
          {verificationSent && (
            <span className="text-xs font-medium text-emerald-700">
              ایمیل تایید ارسال شد
            </span>
          )}
          <button
            type="button"
            onClick={onLogout}
            className="min-h-[44px] px-4 py-2 rounded-xl border border-slate-200 hover:bg-rose-50 hover:text-rose-700 hover:border-rose-200 text-slate-700 text-xs font-semibold transition-colors inline-flex items-center gap-1.5"
          >
            <LogOut className="w-4 h-4" />
            <span>خروج از حساب</span>
          </button>
        </div>
      </div>

      {/* Main Split Grid: Full Profile Edit Form + My Notices Management */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left/Right Col: Profile Form */}
        <section className="lg:col-span-5 bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 space-y-5">
          <div className="space-y-1">
            <h2 className="text-base font-bold text-slate-900">
              اطلاعات حساب کاربری
            </h2>
            <p className="text-xs text-slate-500">
              این مشخصات هنگام ثبت اطلاعیه‌های شما نمایش داده می‌شوند.
            </p>
          </div>

          <form onSubmit={handleSaveProfile} className="space-y-4">
            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-slate-700">
                نام و نام خانوادگی
              </label>
              <div className="relative">
                <User className="w-4 h-4 text-slate-400 absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  required
                  minLength={FIELD_LIMITS.displayNameMin}
                  maxLength={FIELD_LIMITS.displayNameMax}
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  className="w-full min-h-[46px] pr-10 pl-3.5 rounded-xl border border-slate-300 text-sm text-slate-900 focus:outline-none focus:border-indigo-600"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-slate-700">
                سازمان، مجموعه یا کسب‌وکار (اختیاری)
              </label>
              <div className="relative">
                <Building2 className="w-4 h-4 text-slate-400 absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  maxLength={FIELD_LIMITS.organizationMax}
                  value={organization}
                  onChange={(e) => setOrganization(e.target.value)}
                  placeholder="مثلاً: مجتمع فرهنگی سرو"
                  className="w-full min-h-[46px] pr-10 pl-3.5 rounded-xl border border-slate-300 text-sm text-slate-900 focus:outline-none focus:border-indigo-600"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-slate-700">
                شماره تماس (اختیاری)
              </label>
              <div className="relative">
                <Phone className="w-4 h-4 text-slate-400 absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  dir="ltr"
                  maxLength={FIELD_LIMITS.phoneMax}
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="0912..."
                  className="w-full min-h-[46px] pr-10 pl-3.5 rounded-xl border border-slate-300 text-sm text-slate-900 focus:outline-none focus:border-indigo-600"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-slate-700">
                معرفی کوتاه (اختیاری)
              </label>
              <div className="relative">
                <Info className="w-4 h-4 text-slate-400 absolute right-3.5 top-3.5 pointer-events-none" />
                <textarea
                  rows={3}
                  maxLength={FIELD_LIMITS.bioMax}
                  value={bio}
                  onChange={(e) => setBio(e.target.value)}
                  placeholder="توضیح مختصر درباره فعالیت یا مجموعه شما..."
                  className="w-full pr-10 pl-3.5 py-3 rounded-xl border border-slate-300 text-sm text-slate-900 focus:outline-none focus:border-indigo-600 leading-relaxed"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-slate-500">
                ایمیل حساب (غیرقابل تغییر)
              </label>
              <div className="relative">
                <Mail className="w-4 h-4 text-slate-400 absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="email"
                  dir="ltr"
                  disabled
                  value={profile.email}
                  className="w-full min-h-[46px] pr-10 pl-3.5 rounded-xl bg-slate-50 border border-slate-200 text-sm text-slate-500"
                />
              </div>
            </div>

            {profileError && (
              <div className="bg-rose-50 border border-rose-200 rounded-xl p-3 text-xs text-rose-700">
                {profileError}
              </div>
            )}

            {profileSavedMsg && (
              <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-3 text-xs text-emerald-700 inline-flex items-center gap-2 w-full">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>{profileSavedMsg}</span>
              </div>
            )}

            <button
              type="submit"
              disabled={savingProfile}
              className="w-full min-h-[46px] px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-semibold transition-colors inline-flex items-center justify-center gap-2 disabled:opacity-60"
            >
              <Save className="w-4 h-4" />
              {savingProfile ? 'در حال ذخیره...' : 'ذخیره اطلاعات پروفایل'}
            </button>
          </form>
        </section>

        {/* My Notices Management Section */}
        <section className="lg:col-span-7 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-base sm:text-lg font-bold text-slate-900">
                اطلاعیه‌های من
              </h2>
              <p className="text-xs text-slate-500">
                مشاهده وضعیت، ویرایش، حذف و دریافت کد QR اطلاعیه‌های شما
              </p>
            </div>

            <button
              type="button"
              onClick={onCreateNew}
              className="min-h-[44px] px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs sm:text-sm font-semibold transition-colors inline-flex items-center gap-1.5 whitespace-nowrap"
            >
              <Plus className="w-4 h-4" />
              <span>ثبت اطلاعیه جدید</span>
            </button>
          </div>

          <div className="flex items-center gap-1 p-1 bg-slate-200/70 rounded-xl overflow-x-auto">
            {(
              [
                { key: 'all', label: `همه (${notices.length})` },
                {
                  key: 'approved',
                  label: `منتشر شده (${notices.filter((n) => n.status === 'approved').length})`,
                },
                {
                  key: 'pending',
                  label: `در انتظار (${notices.filter((n) => n.status === 'pending').length})`,
                },
                {
                  key: 'rejected',
                  label: `نیاز به اصلاح (${notices.filter((n) => n.status === 'rejected').length})`,
                },
              ] as const
            ).map((tab) => (
              <button
                key={tab.key}
                type="button"
                onClick={() => setFilter(tab.key)}
                className={`min-h-[40px] px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 tabular-nums ${
                  filter === tab.key
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {loadingNotices ? (
            <div className="space-y-3">
              {[1, 2, 3].map((i) => (
                <div
                  key={i}
                  className="h-36 bg-white border border-slate-200 rounded-2xl animate-pulse"
                />
              ))}
            </div>
          ) : filteredNotices.length === 0 ? (
            <div className="bg-white border border-slate-200 rounded-2xl p-8 text-center space-y-4">
              <div className="w-12 h-12 rounded-2xl bg-slate-100 text-slate-500 flex items-center justify-center mx-auto">
                <FileText className="w-6 h-6" />
              </div>
              <div className="space-y-1">
                <h3 className="text-base font-bold text-slate-900">
                  اطلاعیه‌ای در این بخش ثبت نشده است
                </h3>
                <p className="text-sm text-slate-500">
                  اولین اطلاعیه خود را به صورت متنی یا تصویری ثبت کنید.
                </p>
              </div>
              <button
                type="button"
                onClick={onCreateNew}
                className="min-h-[44px] px-5 py-2.5 rounded-xl bg-indigo-600 text-white text-sm font-semibold hover:bg-indigo-700 transition-colors inline-flex items-center gap-2"
              >
                <Plus className="w-4 h-4" />
                ثبت اطلاعیه جدید
              </button>
            </div>
          ) : (
            <div className="space-y-3">
              {filteredNotices.map((notice) => {
                const catMeta = CATEGORY_META[notice.category] ?? CATEGORY_META.general;
                return (
                  <div
                    key={notice.id}
                    className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-5 space-y-3.5"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-start gap-3 min-w-0">
                        <CategoryIcon category={notice.category} />
                        <div className="min-w-0 space-y-1">
                          <div className="flex items-center gap-2 text-xs text-slate-500">
                            <span className={`font-semibold ${catMeta.accentText}`}>
                              {catMeta.shortLabel}
                            </span>
                            <span aria-hidden="true">·</span>
                            <span className="tabular-nums">
                              {formatPersianDate(notice.createdAt)}
                            </span>
                            {notice.hasImage && (
                              <>
                                <span aria-hidden="true">·</span>
                                <span className="text-indigo-600 font-medium">
                                  تصویری
                                </span>
                              </>
                            )}
                          </div>
                          <button
                            type="button"
                            onClick={() => onOpenNotice(notice)}
                            className="text-right text-base font-bold text-slate-900 hover:text-indigo-700 transition-colors line-clamp-2"
                          >
                            {notice.title}
                          </button>
                        </div>
                      </div>
                      <StatusIndicator status={notice.status} />
                    </div>

                    <p className="text-sm text-slate-600 line-clamp-2 leading-relaxed">
                      {notice.summary}
                    </p>

                    {notice.status === 'rejected' && notice.adminNote && (
                      <div className="bg-rose-50 border border-rose-200 rounded-xl p-3 text-xs text-rose-700 leading-relaxed">
                        <span className="font-bold">پاسخ مدیر: </span>
                        {notice.adminNote}
                      </div>
                    )}

                    <div className="pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => onOpenQr(notice)}
                          className="min-h-[44px] px-3 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-semibold transition-colors inline-flex items-center gap-1.5"
                        >
                          <QrCode className="w-4 h-4 text-indigo-600" />
                          <span>کد QR</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => onEditNotice(notice)}
                          className="min-h-[44px] px-3 rounded-xl bg-indigo-50 hover:bg-indigo-100 text-indigo-700 text-xs font-semibold transition-colors inline-flex items-center gap-1.5"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                          <span>ویرایش</span>
                        </button>
                      </div>

                      {confirmDeleteId === notice.id ? (
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            disabled={deletingId === notice.id}
                            onClick={() => handleDeleteNotice(notice)}
                            className="min-h-[40px] px-3 rounded-lg bg-rose-600 text-white text-xs font-semibold hover:bg-rose-700 transition-colors"
                          >
                            {deletingId === notice.id ? '...' : 'تایید حذف'}
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(null)}
                            className="min-h-[40px] px-2.5 rounded-lg bg-slate-100 text-slate-700 text-xs font-medium hover:bg-slate-200 transition-colors"
                          >
                            لغو
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(notice.id)}
                          aria-label="حذف اطلاعیه"
                          className="min-h-[44px] px-3 rounded-xl text-slate-500 hover:text-rose-600 hover:bg-rose-50 transition-colors inline-flex items-center gap-1 text-xs font-medium"
                        >
                          <Trash2 className="w-4 h-4" />
                          <span>حذف</span>
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
