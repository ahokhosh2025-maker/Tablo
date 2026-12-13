import {
  CheckCircle2,
  Eye,
  Pin,
  PinOff,
  QrCode,
  Search,
  Shield,
  ShieldAlert,
  Sparkles,
  Trash2,
  UserCheck,
  UserPlus,
  Users,
  XCircle,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import {
  addAdminRecord,
  deleteAdminRecord,
  fetchAdminRecords,
  fetchAllUsersForAdmin,
  moderateNotice,
  removeNotice,
  seedSampleNotices,
  setUserAdminRole,
} from '../services/noticeService';
import {
  type AdminRecord,
  CATEGORY_META,
  FIELD_LIMITS,
  type Notice,
  type NoticeStatus,
  PRIMARY_ADMIN_EMAIL,
  type UserProfile,
} from '../types';
import { formatPersianDateTime } from '../utils/formatters';
import { CategoryIcon, StatusIndicator } from './CategoryIcon';

interface AdminPanelViewProps {
  notices: Notice[];
  loading: boolean;
  profile: UserProfile;
  onOpenNotice: (notice: Notice) => void;
  onOpenQr: (notice: Notice) => void;
  onReload: () => Promise<void>;
}

export function AdminPanelView({
  notices,
  loading,
  profile,
  onOpenNotice,
  onOpenQr,
  onReload,
}: AdminPanelViewProps) {
  const [statusFilter, setStatusFilter] = useState<'all' | NoticeStatus>('pending');
  const [searchQuery, setSearchQuery] = useState('');
  const [rejectingId, setRejectingId] = useState<string | null>(null);
  const [rejectNote, setRejectNote] = useState('');
  const [busyId, setBusyId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [seeding, setSeeding] = useState(false);

  // Admin & User Role registry management
  const [users, setUsers] = useState<UserProfile[]>([]);
  const [userSearch, setUserSearch] = useState('');
  const [roleBusyUid, setRoleBusyUid] = useState<string | null>(null);
  const [admins, setAdmins] = useState<AdminRecord[]>([]);
  const [newAdminUid, setNewAdminUid] = useState('');
  const [newAdminEmail, setNewAdminEmail] = useState('');
  const [adminError, setAdminError] = useState<string | null>(null);
  const [addingAdmin, setAddingAdmin] = useState(false);

  async function refreshUsersAndAdmins() {
    const [uList, aList] = await Promise.all([
      fetchAllUsersForAdmin().catch(() => [] as UserProfile[]),
      fetchAdminRecords().catch(() => [] as AdminRecord[]),
    ]);
    setUsers(uList);
    setAdmins(aList);
  }

  useEffect(() => {
    void refreshUsersAndAdmins();
  }, []);

  const counts = {
    all: notices.length,
    pending: notices.filter((n) => n.status === 'pending').length,
    approved: notices.filter((n) => n.status === 'approved').length,
    rejected: notices.filter((n) => n.status === 'rejected').length,
  };

  const filtered = notices.filter((n) => {
    const matchesStatus = statusFilter === 'all' || n.status === statusFilter;
    const q = searchQuery.trim().toLowerCase();
    const matchesSearch =
      !q ||
      n.title.toLowerCase().includes(q) ||
      n.authorName.toLowerCase().includes(q) ||
      n.authorOrg.toLowerCase().includes(q) ||
      n.id.toLowerCase().includes(q);
    return matchesStatus && matchesSearch;
  });

  async function handleApprove(notice: Notice) {
    setBusyId(notice.id);
    try {
      await moderateNotice(notice.id, 'approved', '', notice.isPinned);
      await onReload();
    } finally {
      setBusyId(null);
    }
  }

  async function handleConfirmReject(notice: Notice) {
    setBusyId(notice.id);
    try {
      await moderateNotice(
        notice.id,
        'rejected',
        rejectNote.trim() || 'لطفاً محتوای اطلاعیه را بررسی و اصلاح نمایید.',
        false
      );
      setRejectingId(null);
      setRejectNote('');
      await onReload();
    } finally {
      setBusyId(null);
    }
  }

  async function handleTogglePin(notice: Notice) {
    setBusyId(notice.id);
    try {
      await moderateNotice(
        notice.id,
        notice.status,
        notice.adminNote,
        !notice.isPinned
      );
      await onReload();
    } finally {
      setBusyId(null);
    }
  }

  async function handleDelete(notice: Notice) {
    setBusyId(notice.id);
    try {
      await removeNotice(notice.id, notice.hasImage);
      setConfirmDeleteId(null);
      await onReload();
    } finally {
      setBusyId(null);
    }
  }

  async function handleSeedSamples() {
    setSeeding(true);
    try {
      await seedSampleNotices(profile);
      await onReload();
    } finally {
      setSeeding(false);
    }
  }

  async function handleAddAdmin(e: React.FormEvent) {
    e.preventDefault();
    const uid = newAdminUid.trim();
    const email = newAdminEmail.trim();
    if (!FIELD_LIMITS.idPattern.test(uid)) {
      setAdminError('شناسه کاربری (UID) نامعتبر است.');
      return;
    }
    if (!email.includes('@')) {
      setAdminError('ایمیل معتبر وارد کنید.');
      return;
    }
    setAdminError(null);
    setAddingAdmin(true);
    try {
      await addAdminRecord(uid, email, profile.uid);
      setNewAdminUid('');
      setNewAdminEmail('');
      await refreshUsersAndAdmins();
    } catch {
      setAdminError('افزودن مدیر جدید با خطا مواجه شد.');
    } finally {
      setAddingAdmin(false);
    }
  }

  async function handleRemoveAdmin(uid: string) {
    await deleteAdminRecord(uid);
    await refreshUsersAndAdmins();
  }

  async function handleToggleUserRole(targetUser: UserProfile) {
    const isPrimary =
      targetUser.email.toLowerCase() === PRIMARY_ADMIN_EMAIL.toLowerCase();
    if (isPrimary) return;

    const currentlyAdmin =
      targetUser.role === 'admin' || admins.some((a) => a.uid === targetUser.uid);
    if (targetUser.uid === profile.uid && currentlyAdmin) return;

    setAdminError(null);
    setRoleBusyUid(targetUser.uid);
    try {
      await setUserAdminRole(targetUser, !currentlyAdmin, profile.uid);
      await refreshUsersAndAdmins();
    } catch {
      setAdminError('تغییر نقش کاربر در دیتابیس با خطا مواجه شد.');
    } finally {
      setRoleBusyUid(null);
    }
  }

  const adminUidSet = new Set(admins.map((a) => a.uid));
  const filteredUsers = users.filter((u) => {
    const q = userSearch.trim().toLowerCase();
    if (!q) return true;
    return (
      u.displayName.toLowerCase().includes(q) ||
      u.email.toLowerCase().includes(q) ||
      u.organization.toLowerCase().includes(q)
    );
  });

  return (
    <div className="max-w-6xl mx-auto px-4 py-5 sm:py-8 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-slate-900">
            پنل مدیریت و تایید اطلاعیه‌ها
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
            بررسی درخواست‌های کاربران، تایید انتشار عمومی و مدیریت کدهای QR
          </p>
        </div>

        <button
          type="button"
          onClick={handleSeedSamples}
          disabled={seeding}
          className="min-h-[44px] px-4 py-2 rounded-xl bg-white border border-slate-200 hover:bg-slate-50 text-slate-700 text-xs font-semibold transition-colors inline-flex items-center gap-2 disabled:opacity-60"
        >
          <Sparkles className="w-4 h-4 text-indigo-600" />
          <span>{seeding ? 'در حال ایجاد...' : 'افزودن اطلاعیه‌های نمونه'}</span>
        </button>
      </div>

      {/* 4-column KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="bg-white border border-slate-200 rounded-2xl p-4 space-y-1">
          <p className="text-xs text-slate-500">در انتظار تایید</p>
          <p className="text-2xl font-extrabold text-amber-600 tabular-nums">
            {counts.pending}
          </p>
        </div>
        <div className="bg-white border border-slate-200 rounded-2xl p-4 space-y-1">
          <p className="text-xs text-slate-500">منتشر شده</p>
          <p className="text-2xl font-extrabold text-emerald-600 tabular-nums">
            {counts.approved}
          </p>
        </div>
        <div className="bg-white border border-slate-200 rounded-2xl p-4 space-y-1">
          <p className="text-xs text-slate-500">نیاز به اصلاح</p>
          <p className="text-2xl font-extrabold text-rose-600 tabular-nums">
            {counts.rejected}
          </p>
        </div>
        <div className="bg-white border border-slate-200 rounded-2xl p-4 space-y-1">
          <p className="text-xs text-slate-500">کل اطلاعیه‌ها</p>
          <p className="text-2xl font-extrabold text-slate-900 tabular-nums">
            {counts.all}
          </p>
        </div>
      </div>

      {/* Filter & Search Bar */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-xl overflow-x-auto">
          {(
            [
              { key: 'pending', label: `در انتظار (${counts.pending})` },
              { key: 'approved', label: `منتشر شده (${counts.approved})` },
              { key: 'rejected', label: `رد شده (${counts.rejected})` },
              { key: 'all', label: `همه (${counts.all})` },
            ] as const
          ).map((tab) => (
            <button
              key={tab.key}
              type="button"
              onClick={() => setStatusFilter(tab.key)}
              className={`min-h-[40px] px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 tabular-nums ${
                statusFilter === tab.key
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="relative md:w-72">
          <Search className="w-4 h-4 text-slate-400 absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="جستجو در عنوان، نویسنده یا شناسه..."
            className="w-full min-h-[44px] pr-10 pl-3.5 rounded-xl bg-white border border-slate-200 text-xs sm:text-sm text-slate-900 focus:outline-none focus:border-indigo-600"
          />
        </div>
      </div>

      {/* Moderation List */}
      {loading ? (
        <div className="space-y-3">
          {[1, 2, 3].map((i) => (
            <div
              key={i}
              className="h-36 bg-white border border-slate-200 rounded-2xl animate-pulse"
            />
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-2xl p-8 text-center space-y-2">
          <p className="text-base font-bold text-slate-900">
            موردی برای نمایش وجود ندارد
          </p>
          <p className="text-sm text-slate-500">
            {statusFilter === 'pending'
              ? 'همه اطلاعیه‌های در انتظار بررسی شده‌اند.'
              : 'اطلاعیه‌ای مطابق با فیلتر انتخابی پیدا نشد.'}
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {filtered.map((notice) => {
            const catMeta = CATEGORY_META[notice.category] ?? CATEGORY_META.general;
            const isBusy = busyId === notice.id;

            return (
              <div
                key={notice.id}
                className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-5 space-y-4"
              >
                <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4">
                  <div className="flex items-start gap-3 min-w-0 flex-1">
                    <CategoryIcon category={notice.category} />
                    <div className="min-w-0 space-y-1.5 flex-1">
                      <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                        <span className={`font-semibold ${catMeta.accentText}`}>
                          {catMeta.label}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span className="font-medium text-slate-700">
                          {notice.authorName}
                        </span>
                        {notice.authorOrg && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span>{notice.authorOrg}</span>
                          </>
                        )}
                        <span aria-hidden="true">·</span>
                        <span className="tabular-nums">
                          {formatPersianDateTime(notice.createdAt)}
                        </span>
                      </div>

                      <h3 className="text-base font-bold text-slate-900">
                        {notice.title}
                      </h3>

                      <p className="text-sm text-slate-600 leading-relaxed">
                        {notice.summary}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-3 shrink-0">
                    <StatusIndicator status={notice.status} />
                    {notice.isPinned && (
                      <span className="inline-flex items-center gap-1 text-xs font-semibold text-indigo-600">
                        <Pin className="w-3.5 h-3.5" />
                        سنجاق شده
                      </span>
                    )}
                  </div>
                </div>

                {rejectingId === notice.id && (
                  <div className="bg-rose-50/70 border border-rose-200 rounded-xl p-3.5 space-y-3">
                    <label className="block text-xs font-semibold text-rose-800">
                      دلیل رد یا درخواست اصلاح (نمایش به کاربر):
                    </label>
                    <input
                      type="text"
                      maxLength={FIELD_LIMITS.adminNoteMax}
                      value={rejectNote}
                      onChange={(e) => setRejectNote(e.target.value)}
                      placeholder="مثلاً: لطفاً ساعت و آدرس دقیق رویداد را اضافه کنید."
                      className="w-full min-h-[44px] px-3 rounded-xl bg-white border border-rose-200 text-sm text-slate-900 focus:outline-none focus:border-rose-500"
                    />
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => handleConfirmReject(notice)}
                        className="min-h-[40px] px-4 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold transition-colors"
                      >
                        ثبت رد اطلاعیه
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setRejectingId(null);
                          setRejectNote('');
                        }}
                        className="min-h-[40px] px-3 rounded-xl bg-white border border-slate-200 text-slate-700 text-xs font-medium hover:bg-slate-50"
                      >
                        انصراف
                      </button>
                    </div>
                  </div>
                )}

                <div className="pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    {notice.status !== 'approved' && (
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => handleApprove(notice)}
                        className="min-h-[44px] px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold transition-colors inline-flex items-center gap-1.5 disabled:opacity-60"
                      >
                        <CheckCircle2 className="w-4 h-4" />
                        <span>تایید و انتشار</span>
                      </button>
                    )}

                    {notice.status !== 'rejected' && (
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => {
                          setRejectingId(notice.id);
                          setRejectNote(notice.adminNote || '');
                        }}
                        className="min-h-[44px] px-3.5 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 text-xs font-semibold transition-colors inline-flex items-center gap-1.5 disabled:opacity-60"
                      >
                        <XCircle className="w-4 h-4" />
                        <span>رد / اصلاح</span>
                      </button>
                    )}

                    {notice.status === 'approved' && (
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => handleTogglePin(notice)}
                        className="min-h-[44px] px-3.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-semibold transition-colors inline-flex items-center gap-1.5 disabled:opacity-60"
                      >
                        {notice.isPinned ? (
                          <>
                            <PinOff className="w-4 h-4 text-slate-600" />
                            <span>برداشتن سنجاق</span>
                          </>
                        ) : (
                          <>
                            <Pin className="w-4 h-4 text-indigo-600" />
                            <span>سنجاق به بالا</span>
                          </>
                        )}
                      </button>
                    )}
                  </div>

                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => onOpenNotice(notice)}
                      className="min-h-[44px] px-3 rounded-xl border border-slate-200 text-xs font-medium text-slate-700 hover:bg-slate-50 transition-colors inline-flex items-center gap-1.5"
                    >
                      <Eye className="w-4 h-4" />
                      <span>مشاهده</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => onOpenQr(notice)}
                      className="min-h-[44px] px-3 rounded-xl border border-slate-200 text-xs font-medium text-slate-700 hover:bg-slate-50 transition-colors inline-flex items-center gap-1.5"
                    >
                      <QrCode className="w-4 h-4 text-indigo-600" />
                      <span>QR</span>
                    </button>

                    {confirmDeleteId === notice.id ? (
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => handleDelete(notice)}
                          className="min-h-[40px] px-3 rounded-lg bg-rose-600 text-white text-xs font-semibold hover:bg-rose-700"
                        >
                          حذف شود
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(null)}
                          className="min-h-[40px] px-2.5 rounded-lg bg-slate-100 text-slate-700 text-xs font-medium"
                        >
                          لغو
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(notice.id)}
                        aria-label="حذف اطلاعیه"
                        className="min-h-[44px] min-w-[44px] rounded-xl text-slate-500 hover:text-rose-600 hover:bg-rose-50 transition-colors flex items-center justify-center"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Database Roles & Admin Access Delegation */}
      <section className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="space-y-1">
            <div className="flex items-center gap-2.5">
              <Shield className="w-5 h-5 text-indigo-600" />
              <h2 className="text-base font-bold text-slate-900">
                مدیریت نقش‌ها و دسترسی پنل مدیر
              </h2>
            </div>
            <p className="text-xs text-slate-500">
              مدیر اول سیستم:{' '}
              <span dir="ltr" className="font-mono-code font-semibold text-slate-700">
                {PRIMARY_ADMIN_EMAIL}
              </span>
            </p>
          </div>

          <div className="relative sm:w-64">
            <Search className="w-4 h-4 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={userSearch}
              onChange={(e) => setUserSearch(e.target.value)}
              placeholder="جستجوی نام یا ایمیل کاربر..."
              className="w-full min-h-[42px] pr-9 pl-3 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-900 focus:outline-none focus:border-indigo-600"
            />
          </div>
        </div>

        {adminError && (
          <div className="bg-rose-50 border border-rose-200 rounded-xl p-3 text-xs text-rose-700">
            {adminError}
          </div>
        )}

        {/* Registered Users & Roles List */}
        {filteredUsers.length > 0 ? (
          <div className="divide-y divide-slate-100 border border-slate-200 rounded-xl overflow-hidden">
            {filteredUsers.map((u) => {
              const isPrimaryUser =
                u.email.toLowerCase() === PRIMARY_ADMIN_EMAIL.toLowerCase();
              const isUserAdmin =
                isPrimaryUser || u.role === 'admin' || adminUidSet.has(u.uid);
              const isSelf = u.uid === profile.uid;
              const isRoleBusy = roleBusyUid === u.uid;

              return (
                <div
                  key={u.uid}
                  className="p-3.5 sm:px-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white"
                >
                  <div className="min-w-0 space-y-0.5">
                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      <span className="text-sm font-bold text-slate-900">
                        {u.displayName}
                      </span>
                      <span aria-hidden="true" className="text-slate-300">·</span>
                      <span
                        className={`font-semibold inline-flex items-center gap-1 ${
                          isPrimaryUser
                            ? 'text-indigo-700'
                            : isUserAdmin
                              ? 'text-emerald-700'
                              : 'text-slate-500'
                        }`}
                      >
                        {isUserAdmin ? (
                          <UserCheck className="w-3.5 h-3.5" />
                        ) : (
                          <Users className="w-3.5 h-3.5" />
                        )}
                        {isPrimaryUser
                          ? 'مدیر اول (اصلی)'
                          : isUserAdmin
                            ? 'نقش مدیر (admin)'
                            : 'کاربر عادی (user)'}
                      </span>
                    </div>
                    <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                      <span dir="ltr" className="font-mono-code truncate">
                        {u.email}
                      </span>
                      {u.organization && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="truncate">{u.organization}</span>
                        </>
                      )}
                    </div>
                  </div>

                  <div className="shrink-0">
                    {isPrimaryUser ? (
                      <span className="text-xs font-medium text-slate-400">
                        غیرقابل تغییر
                      </span>
                    ) : isSelf && isUserAdmin ? (
                      <span className="text-xs font-medium text-slate-400">
                        حساب فعال شما
                      </span>
                    ) : (
                      <button
                        type="button"
                        disabled={isRoleBusy}
                        onClick={() => handleToggleUserRole(u)}
                        className={`min-h-[40px] px-3.5 rounded-xl text-xs font-semibold transition-colors inline-flex items-center gap-1.5 disabled:opacity-60 ${
                          isUserAdmin
                            ? 'bg-rose-50 hover:bg-rose-100 text-rose-700'
                            : 'bg-indigo-50 hover:bg-indigo-100 text-indigo-700'
                        }`}
                      >
                        {isUserAdmin ? (
                          <>
                            <ShieldAlert className="w-3.5 h-3.5" />
                            <span>{isRoleBusy ? '...' : 'لغو نقش مدیر'}</span>
                          </>
                        ) : (
                          <>
                            <UserPlus className="w-3.5 h-3.5" />
                            <span>{isRoleBusy ? '...' : 'ارتقا به نقش مدیر'}</span>
                          </>
                        )}
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          <p className="text-xs text-slate-500">
            کاربری مطابق با جستجو یافت نشد.
          </p>
        )}

        {/* Direct UID Assignment (optional fallback) */}
        <details className="pt-2">
          <summary className="text-xs font-semibold text-slate-600 cursor-pointer hover:text-slate-900 select-none">
            ثبت دستی مدیر با شناسه کاربری (UID)
          </summary>
          <div className="mt-3 space-y-3">
            <form
              onSubmit={handleAddAdmin}
              className="grid grid-cols-1 sm:grid-cols-12 gap-2.5"
            >
              <input
                type="text"
                dir="ltr"
                required
                value={newAdminUid}
                onChange={(e) => setNewAdminUid(e.target.value)}
                placeholder="User UID"
                className="sm:col-span-5 min-h-[44px] px-3.5 rounded-xl border border-slate-300 text-xs font-mono-code text-slate-900 focus:outline-none focus:border-indigo-600"
              />
              <input
                type="email"
                dir="ltr"
                required
                value={newAdminEmail}
                onChange={(e) => setNewAdminEmail(e.target.value)}
                placeholder="admin@example.com"
                className="sm:col-span-5 min-h-[44px] px-3.5 rounded-xl border border-slate-300 text-xs font-mono-code text-slate-900 focus:outline-none focus:border-indigo-600"
              />
              <button
                type="submit"
                disabled={addingAdmin}
                className="sm:col-span-2 min-h-[44px] px-4 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold transition-colors inline-flex items-center justify-center gap-1.5 disabled:opacity-60"
              >
                <UserPlus className="w-4 h-4" />
                <span>افزودن</span>
              </button>
            </form>

            {admins.length > 0 && (
              <div className="divide-y divide-slate-100 border-t border-slate-100">
                {admins.map((adm) => {
                  const isPrimaryAdminRecord =
                    adm.email.toLowerCase() === PRIMARY_ADMIN_EMAIL.toLowerCase();
                  return (
                    <div
                      key={adm.uid}
                      className="py-2.5 flex items-center justify-between gap-3 text-xs"
                    >
                      <div className="min-w-0">
                        <p className="font-semibold text-slate-800 truncate" dir="ltr">
                          {adm.email}{' '}
                          <span className="text-slate-400 font-normal">
                            ({adm.role === 'super_admin' ? 'super_admin' : 'admin'})
                          </span>
                        </p>
                        <p className="font-mono-code text-slate-400 truncate" dir="ltr">
                          {adm.uid}
                        </p>
                      </div>
                      {adm.uid !== profile.uid && !isPrimaryAdminRecord && (
                        <button
                          type="button"
                          onClick={() => handleRemoveAdmin(adm.uid)}
                          className="min-h-[36px] px-3 rounded-lg text-rose-600 hover:bg-rose-50 font-medium"
                        >
                          حذف دسترسی
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </details>
      </section>
    </div>
  );
}
