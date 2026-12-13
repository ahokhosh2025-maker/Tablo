import { onAuthStateChanged, type User as FirebaseUser } from 'firebase/auth';
import {
  Home,
  LogIn,
  Megaphone,
  Plus,
  PlusCircle,
  QrCode,
  RefreshCw,
  Search,
  ShieldCheck,
  UserCheck,
  UserCircle2,
  WifiOff,
} from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { AdminPanelView } from './components/AdminPanelView';
import { AuthSheet } from './components/AuthSheet';
import { NoticeCard } from './components/NoticeCard';
import { NoticeDetailView } from './components/NoticeDetailView';
import { NoticeFormView } from './components/NoticeFormView';
import { ProfilePageView } from './components/ProfilePageView';
import { QrModal } from './components/QrModal';
import { sendEmailVerification } from 'firebase/auth';
import { auth, logoutUser } from './firebase';
import {
  checkIsAdmin,
  ensureAdminBootstrapInDb,
  fetchAllNoticesForAdmin,
  fetchApprovedNotices,
  fetchMyNotices,
  fetchNoticeById,
  getUserProfile,
} from './services/noticeService';
import {
  CATEGORY_META,
  FIELD_LIMITS,
  isBootstrappedAdminEmail,
  type Notice,
  type NoticeCategory,
  type UserProfile,
} from './types';

type ActiveView = 'home' | 'detail' | 'create' | 'profile' | 'admin';

const FILTER_CATEGORIES: Array<{ key: 'all' | NoticeCategory; label: string }> = [
  { key: 'all', label: 'همه' },
  { key: 'general', label: CATEGORY_META.general.shortLabel },
  { key: 'event', label: CATEGORY_META.event.shortLabel },
  { key: 'urgent', label: CATEGORY_META.urgent.shortLabel },
  { key: 'education', label: CATEGORY_META.education.shortLabel },
  { key: 'business', label: CATEGORY_META.business.shortLabel },
  { key: 'community', label: CATEGORY_META.community.shortLabel },
];

function getInitialNoticeIdFromUrl(): string | null {
  if (typeof window === 'undefined') return null;
  const pathSeg = window.location.pathname.replace(/^\/+|\/+$/g, '');
  if (
    pathSeg &&
    !pathSeg.includes('/') &&
    !pathSeg.includes('.') &&
    FIELD_LIMITS.idPattern.test(pathSeg)
  ) {
    return decodeURIComponent(pathSeg);
  }
  const params = new URLSearchParams(window.location.search);
  const id = params.get('notice');
  return id ? id.trim() : null;
}

export default function App() {
  const [authReady, setAuthReady] = useState(false);
  const [firebaseUser, setFirebaseUser] = useState<FirebaseUser | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);

  const [view, setView] = useState<ActiveView>(() =>
    getInitialNoticeIdFromUrl() ? 'detail' : 'home'
  );
  const [selectedNoticeId, setSelectedNoticeId] = useState<string | null>(() =>
    getInitialNoticeIdFromUrl()
  );

  // Public board state
  const [publicNotices, setPublicNotices] = useState<Notice[]>([]);
  const [loadingPublic, setLoadingPublic] = useState(true);
  const [categoryFilter, setCategoryFilter] = useState<'all' | NoticeCategory>('all');
  const [searchQuery, setSearchQuery] = useState('');

  // Detail state
  const [detailNotice, setDetailNotice] = useState<Notice | null>(null);
  const [loadingDetail, setLoadingDetail] = useState(false);
  const [detailError, setDetailError] = useState<string | null>(null);

  // User notices state
  const [myNotices, setMyNotices] = useState<Notice[]>([]);
  const [loadingMy, setLoadingMy] = useState(false);

  // Admin notices state
  const [adminNotices, setAdminNotices] = useState<Notice[]>([]);
  const [loadingAdmin, setLoadingAdmin] = useState(false);

  // Modals & editing
  const [authSheetOpen, setAuthSheetOpen] = useState(false);
  const [authMode, setAuthMode] = useState<'login' | 'register'>('login');
  const [qrModalNotice, setQrModalNotice] = useState<Notice | null>(null);
  const [editingNotice, setEditingNotice] = useState<Notice | null>(null);
  const [connectionError, setConnectionError] = useState(false);

  const [verificationNoticeSent, setVerificationNoticeSent] = useState(false);

  const syncUserProfile = useCallback(async (user: FirebaseUser) => {
    try {
      const [prof, adminFlag] = await Promise.all([
        getUserProfile(user.uid),
        checkIsAdmin(user.uid, user.email, user.emailVerified),
      ]);
      setConnectionError(false);

      const isBootstrappedVerified =
        user.emailVerified && isBootstrappedAdminEmail(user.email);
      if (isBootstrappedVerified) {
        await ensureAdminBootstrapInDb(user.uid, user.email || '');
      }

      const effectiveAdmin =
        adminFlag ||
        (Boolean(prof) && prof?.role === 'admin' && (user.emailVerified || !isBootstrappedAdminEmail(user.email)));

      setProfile(
        prof && isBootstrappedVerified && prof.role !== 'admin'
          ? { ...prof, role: 'admin' }
          : prof
      );
      setIsAdmin(Boolean(effectiveAdmin));
      if (!prof) {
        setAuthMode('register');
        setAuthSheetOpen(true);
      }
    } catch {
      setConnectionError(true);
      setProfile(null);
      setIsAdmin(false);
    }
  }, []);

  // Auth subscription
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      setFirebaseUser(user);
      if (user) {
        await syncUserProfile(user);
      } else {
        setProfile(null);
        setIsAdmin(false);
        setMyNotices([]);
        setAdminNotices([]);
      }
      setAuthReady(true);
    });
    return unsubscribe;
  }, [syncUserProfile]);

  const loadPublic = useCallback(async () => {
    setLoadingPublic(true);
    try {
      const items = await fetchApprovedNotices();
      setPublicNotices(items);
      setConnectionError(false);
    } catch {
      setConnectionError(true);
    } finally {
      setLoadingPublic(false);
    }
  }, []);

  const loadMyNotices = useCallback(async (uid: string) => {
    setLoadingMy(true);
    try {
      const items = await fetchMyNotices(uid);
      setMyNotices(items);
      setConnectionError(false);
    } catch {
      setConnectionError(true);
    } finally {
      setLoadingMy(false);
    }
  }, []);

  const loadAdminNotices = useCallback(async () => {
    setLoadingAdmin(true);
    try {
      const items = await fetchAllNoticesForAdmin();
      setAdminNotices(items);
      setConnectionError(false);
    } catch {
      setConnectionError(true);
    } finally {
      setLoadingAdmin(false);
    }
  }, []);

  // Load public board on startup
  useEffect(() => {
    void loadPublic();
  }, [loadPublic]);

  // Load user / admin lists when authenticated and viewing those tabs
  useEffect(() => {
    if (!authReady || !firebaseUser) return;
    if (view === 'profile') {
      void loadMyNotices(firebaseUser.uid);
    }
    if (view === 'admin' && isAdmin) {
      void loadAdminNotices();
    }
  }, [authReady, firebaseUser, isAdmin, view, loadMyNotices, loadAdminNotices]);

  // Load dedicated notice when selectedNoticeId changes
  useEffect(() => {
    if (view !== 'detail' || !selectedNoticeId) return;
    let cancelled = false;
    setLoadingDetail(true);
    setDetailError(null);

    void fetchNoticeById(selectedNoticeId)
      .then((item) => {
        if (cancelled) return;
        if (!item) {
          setDetailNotice(null);
          setDetailError('این اطلاعیه یافت نشد یا حذف شده است.');
        } else {
          setDetailNotice(item);
        }
      })
      .catch(() => {
        if (cancelled) return;
        setDetailNotice(null);
        setDetailError(
          'این اطلاعیه در دسترس نیست یا هنوز توسط مدیر برای انتشار عمومی تایید نشده است.'
        );
      })
      .finally(() => {
        if (!cancelled) setLoadingDetail(false);
      });

    return () => {
      cancelled = true;
    };
  }, [view, selectedNoticeId, authReady, firebaseUser?.uid]);

  // Sync browser history back/forward
  useEffect(() => {
    function handlePopState() {
      const id = getInitialNoticeIdFromUrl();
      if (id) {
        setSelectedNoticeId(id);
        setView('detail');
      } else {
        setSelectedNoticeId(null);
        setView('home');
      }
    }
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  function navigateHome() {
    setSelectedNoticeId(null);
    setEditingNotice(null);
    setView('home');
    if (window.location.pathname !== '/' || window.location.search) {
      window.history.pushState(null, '', '/');
    }
    void loadPublic();
  }

  function openNoticeDetail(notice: Notice | string) {
    const id = typeof notice === 'string' ? notice : notice.id;
    setSelectedNoticeId(id);
    if (typeof notice !== 'string') {
      setDetailNotice(notice);
    }
    setView('detail');
    window.history.pushState(null, '', `/${encodeURIComponent(id)}`);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function requireAuthThen(
    action: () => void,
    preferredTab: 'login' | 'register' = 'login'
  ) {
    if (firebaseUser && !profile && connectionError) {
      void syncUserProfile(firebaseUser);
      return;
    }
    if (!firebaseUser || !profile) {
      setAuthMode(preferredTab);
      setAuthSheetOpen(true);
      return;
    }
    action();
  }

  function handleOpenCreate() {
    requireAuthThen(() => {
      setEditingNotice(null);
      setView('create');
      window.scrollTo({ top: 0, behavior: 'smooth' });
    });
  }

  function handleOpenProfile() {
    requireAuthThen(() => {
      setEditingNotice(null);
      setView('profile');
      window.scrollTo({ top: 0, behavior: 'smooth' });
    });
  }

  function handleOpenAdmin() {
    if (!isAdmin) return;
    setView('admin');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  async function handleLogout() {
    await logoutUser();
    if (view === 'profile' || view === 'create' || view === 'admin') {
      navigateHome();
    }
  }

  const filteredPublic = publicNotices.filter((item) => {
    const matchesCategory =
      categoryFilter === 'all' || item.category === categoryFilter;
    const q = searchQuery.trim().toLowerCase();
    const matchesSearch =
      !q ||
      item.title.toLowerCase().includes(q) ||
      item.summary.toLowerCase().includes(q) ||
      item.authorName.toLowerCase().includes(q) ||
      item.authorOrg.toLowerCase().includes(q) ||
      item.location.toLowerCase().includes(q);
    return matchesCategory && matchesSearch;
  });

  const pendingCountForAdmin = adminNotices.filter(
    (n) => n.status === 'pending'
  ).length;

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col">
      {/* Desktop Top Bar (3-zone contract) + Compact Mobile Top App Bar */}
      <header className="sticky top-0 z-30 bg-white/90 backdrop-blur-md border-b border-slate-200/80">
        {/* Desktop Header */}
        <div className="hidden md:flex max-w-6xl mx-auto px-6 h-16 items-center justify-between gap-8">
          <button
            type="button"
            onClick={navigateHome}
            className="text-xl font-extrabold tracking-tight text-slate-900 whitespace-nowrap shrink-0 inline-flex items-center gap-2"
          >
            <span className="w-8 h-8 rounded-xl bg-indigo-600 text-white flex items-center justify-center">
              <Megaphone className="w-4 h-4" />
            </span>
            <span>تابلو</span>
          </button>

          <nav className="flex items-center gap-6 text-sm font-medium text-slate-600">
            <button
              type="button"
              onClick={navigateHome}
              className={`whitespace-nowrap shrink-0 hover:text-slate-900 transition-colors ${
                view === 'home' ? 'text-indigo-600 font-bold' : ''
              }`}
            >
              تابلوی اطلاعیه‌ها
            </button>
            <button
              type="button"
              onClick={handleOpenProfile}
              className={`whitespace-nowrap shrink-0 hover:text-slate-900 transition-colors inline-flex items-center gap-1.5 ${
                view === 'profile' ? 'text-indigo-600 font-bold' : ''
              }`}
            >
              {firebaseUser && profile ? (
                <>
                  <UserCheck className="w-4 h-4 text-emerald-600" />
                  <span>پروفایل و اطلاعیه‌های من</span>
                </>
              ) : (
                <span>پروفایل و اطلاعیه‌های من</span>
              )}
            </button>
            {isAdmin && (
              <button
                type="button"
                onClick={handleOpenAdmin}
                className={`whitespace-nowrap shrink-0 hover:text-slate-900 transition-colors inline-flex items-center gap-1.5 ${
                  view === 'admin' ? 'text-indigo-600 font-bold' : ''
                }`}
              >
                <span>پنل مدیر</span>
                {pendingCountForAdmin > 0 && (
                  <span className="text-xs font-bold text-amber-700 tabular-nums">
                    ({pendingCountForAdmin})
                  </span>
                )}
              </button>
            )}
            {!firebaseUser && (
              <button
                type="button"
                onClick={() => {
                  setAuthMode('login');
                  setAuthSheetOpen(true);
                }}
                className="whitespace-nowrap shrink-0 hover:text-slate-900 transition-colors"
              >
                ورود / ثبت‌نام
              </button>
            )}
          </nav>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleOpenCreate}
              className="min-h-[40px] px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold transition-colors inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
            >
              <Plus className="w-4 h-4" />
              <span>ثبت اطلاعیه</span>
            </button>
          </div>
        </div>

        {/* Mobile Compact App Bar (52px) */}
        <div className="flex md:hidden h-[52px] px-4 items-center justify-between">
          <button
            type="button"
            onClick={navigateHome}
            className="text-base font-extrabold text-slate-900 inline-flex items-center gap-2 whitespace-nowrap"
          >
            <span className="w-7 h-7 rounded-lg bg-indigo-600 text-white flex items-center justify-center">
              <Megaphone className="w-3.5 h-3.5" />
            </span>
            <span>تابلو</span>
          </button>

          <div className="flex items-center gap-1">
            {firebaseUser && profile ? (
              <>
                {isAdmin && (
                  <button
                    type="button"
                    onClick={handleOpenAdmin}
                    className={`min-h-[44px] px-2.5 rounded-xl text-xs font-semibold inline-flex items-center gap-1 ${
                      view === 'admin'
                        ? 'bg-indigo-50 text-indigo-700'
                        : 'text-slate-700 hover:bg-slate-100'
                    }`}
                  >
                    <ShieldCheck className="w-4 h-4 text-indigo-600" />
                    <span>مدیریت</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={handleOpenProfile}
                  className="min-h-[44px] px-2.5 rounded-xl text-xs font-semibold text-slate-700 hover:bg-slate-100 inline-flex items-center gap-1.5"
                >
                  <UserCircle2 className="w-4 h-4 text-indigo-600" />
                  <span className="max-w-[100px] truncate">{profile.displayName}</span>
                </button>
              </>
            ) : (
              <button
                type="button"
                onClick={() => {
                  setAuthMode('login');
                  setAuthSheetOpen(true);
                }}
                className="min-h-[44px] px-3 rounded-xl bg-indigo-50 text-indigo-700 text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap"
              >
                <LogIn className="w-4 h-4" />
                <span>ورود / ثبت‌نام</span>
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 pb-24 md:pb-12">
        {connectionError && (
          <div className="max-w-6xl mx-auto px-4 sm:px-6 pt-4">
            <div className="bg-amber-50 border border-amber-200 rounded-2xl p-3.5 sm:p-4 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2.5 text-xs sm:text-sm text-amber-900">
                <WifiOff className="w-4 h-4 text-amber-700 shrink-0" />
                <span>
                  در برقراری ارتباط با سرور دیتابیس اختلال وجود دارد. لطفاً وضعیت اینترنت خود را بررسی کنید و دوباره تلاش نمایید.
                </span>
              </div>
              <button
                type="button"
                onClick={() => {
                  void loadPublic();
                  if (firebaseUser) {
                    void syncUserProfile(firebaseUser);
                  }
                }}
                className="min-h-[40px] px-3.5 py-1.5 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-semibold transition-colors inline-flex items-center gap-1.5 shrink-0"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>تلاش مجدد</span>
              </button>
            </div>
          </div>
        )}
        {firebaseUser &&
          !isAdmin &&
          !firebaseUser.emailVerified &&
          isBootstrappedAdminEmail(firebaseUser.email) && (
            <div className="max-w-6xl mx-auto px-4 sm:px-6 pt-4">
              <div className="bg-indigo-50 border border-indigo-200 rounded-2xl p-3.5 sm:p-4 flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2.5 text-xs sm:text-sm text-indigo-900">
                  <ShieldCheck className="w-4 h-4 text-indigo-600 shrink-0" />
                  <span>
                    ایمیل شما به عنوان مدیر اول ثبت شده است. برای فعال‌سازی دسترسی پنل مدیر در دیتابیس، لطفاً با حساب گوگل وارد شوید یا ایمیل خود را از طریق لینک ارسال‌شده تایید کنید.
                  </span>
                </div>
                <button
                  type="button"
                  onClick={async () => {
                    try {
                      await sendEmailVerification(firebaseUser);
                      setVerificationNoticeSent(true);
                    } catch {
                      // Ignore rate-limit
                    }
                  }}
                  className="min-h-[40px] px-3.5 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold transition-colors shrink-0"
                >
                  {verificationNoticeSent ? 'ایمیل تایید ارسال شد' : 'ارسال ایمیل تایید'}
                </button>
              </div>
            </div>
          )}
        {view === 'home' && (
          <div className="max-w-6xl mx-auto px-4 sm:px-6 py-5 sm:py-8 space-y-6">
            {/* Compact Hero Action Banner */}
            <section className="bg-white border border-slate-200/90 rounded-2xl p-5 sm:p-7 flex flex-col lg:flex-row lg:items-center justify-between gap-5">
              <div className="space-y-2 max-w-2xl">
                <div className="flex items-center gap-2 text-xs font-medium text-indigo-700">
                  <QrCode className="w-4 h-4 shrink-0" />
                  <span>سرویس انتشار اطلاعیه متنی و تصویری با کد QR اختصاصی</span>
                </div>
                <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 leading-tight [text-wrap:balance]">
                  اطلاعیه‌های تاییدشده با لینک و کیوآر کد آماده اشتراک‌گذاری
                </h1>
                <p className="text-sm sm:text-[15px] text-slate-600 leading-relaxed">
                  اطلاعیه خود را به صورت متنی یا تصویر آماده ثبت کنید تا پس از تایید مدیر منتشر شود، تصویر کیوآر کد اختصاصی را دانلود کنید و با یک اسکن در دسترس همه قرار دهید.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                <button
                  type="button"
                  onClick={handleOpenCreate}
                  className="min-h-[46px] px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-semibold transition-colors inline-flex items-center gap-2 whitespace-nowrap"
                >
                  <PlusCircle className="w-4 h-4" />
                  <span>ثبت اطلاعیه جدید</span>
                </button>
                {firebaseUser ? (
                  <button
                    type="button"
                    onClick={handleOpenProfile}
                    className="min-h-[46px] px-4 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-sm font-semibold transition-colors whitespace-nowrap"
                  >
                    پروفایل و اطلاعیه‌های من
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      setAuthMode('register');
                      setAuthSheetOpen(true);
                    }}
                    className="min-h-[46px] px-4 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-sm font-semibold transition-colors whitespace-nowrap"
                  >
                    ثبت‌نام سریع
                  </button>
                )}
              </div>
            </section>

            {/* Search & Category Filters */}
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
              <div className="flex items-center gap-1 p-1 bg-slate-200/70 rounded-xl overflow-x-auto">
                {FILTER_CATEGORIES.map((cat) => (
                  <button
                    key={cat.key}
                    type="button"
                    onClick={() => setCategoryFilter(cat.key)}
                    className={`min-h-[40px] px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                      categoryFilter === cat.key
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {cat.label}
                  </button>
                ))}
              </div>

              <div className="relative md:w-80">
                <Search className="w-4 h-4 text-slate-400 absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="جستجو در عنوان، مکان یا منتشرکننده..."
                  className="w-full min-h-[44px] pr-10 pl-3.5 rounded-xl bg-white border border-slate-200 text-xs sm:text-sm text-slate-900 focus:outline-none focus:border-indigo-600"
                />
              </div>
            </div>

            {/* Public Approved Notices Grid */}
            {loadingPublic ? (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {[1, 2, 3, 4, 5, 6].map((i) => (
                  <div
                    key={i}
                    className="h-52 bg-white border border-slate-200 rounded-2xl animate-pulse"
                  />
                ))}
              </div>
            ) : filteredPublic.length === 0 ? (
              <div className="bg-white border border-slate-200 rounded-2xl p-8 sm:p-12 text-center space-y-4">
                <div className="w-12 h-12 rounded-2xl bg-indigo-50 text-indigo-600 flex items-center justify-center mx-auto">
                  <Megaphone className="w-6 h-6" />
                </div>
                <div className="space-y-1 max-w-md mx-auto">
                  <h2 className="text-base font-bold text-slate-900">
                    {publicNotices.length === 0
                      ? 'هنوز اطلاعیه تاییدشده‌ای منتشر نشده است'
                      : 'اطلاعیه‌ای با این جستجو پیدا نشد'}
                  </h2>
                  <p className="text-sm text-slate-500">
                    {publicNotices.length === 0
                      ? 'اولین اطلاعیه را ثبت کنید تا پس از تایید مدیر در این تابلو نمایش داده شود.'
                      : 'عبارت جستجو یا دسته‌بندی انتخاب‌شده را تغییر دهید.'}
                  </p>
                </div>
                <div className="flex flex-wrap items-center justify-center gap-2">
                  {publicNotices.length === 0 && (
                    <button
                      type="button"
                      onClick={handleOpenCreate}
                      className="min-h-[44px] px-5 py-2.5 rounded-xl bg-indigo-600 text-white text-sm font-semibold hover:bg-indigo-700 transition-colors"
                    >
                      ثبت اولین اطلاعیه
                    </button>
                  )}
                  {isAdmin && publicNotices.length === 0 && (
                    <button
                      type="button"
                      onClick={handleOpenAdmin}
                      className="min-h-[44px] px-4 py-2.5 rounded-xl bg-slate-900 text-white text-sm font-semibold hover:bg-slate-800 transition-colors"
                    >
                      ورود به پنل مدیر
                    </button>
                  )}
                </div>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {filteredPublic.map((notice) => (
                  <NoticeCard
                    key={notice.id}
                    notice={notice}
                    onOpenNotice={openNoticeDetail}
                    onOpenQrModal={setQrModalNotice}
                  />
                ))}
              </div>
            )}
          </div>
        )}

        {view === 'detail' && (
          <NoticeDetailView
            notice={detailNotice}
            loading={loadingDetail}
            errorMsg={detailError}
            currentUid={firebaseUser?.uid}
            isAdmin={isAdmin}
            onBack={navigateHome}
            onEditNotice={(n) => {
              setEditingNotice(n);
              setView('create');
            }}
            onOpenAdminPanel={isAdmin ? handleOpenAdmin : undefined}
          />
        )}

        {view === 'create' && profile && (
          <NoticeFormView
            profile={profile}
            isAdmin={isAdmin}
            editingNotice={editingNotice}
            onCancel={() => {
              setEditingNotice(null);
              navigateHome();
            }}
            onSuccess={(noticeId, createdDirectly) => {
              setEditingNotice(null);
              if (createdDirectly) {
                void loadPublic();
              }
              if (firebaseUser) {
                void loadMyNotices(firebaseUser.uid);
              }
              openNoticeDetail(noticeId);
            }}
          />
        )}

        {view === 'profile' && firebaseUser && profile && (
          <ProfilePageView
            firebaseUser={firebaseUser}
            profile={profile}
            isAdmin={isAdmin}
            notices={myNotices}
            loadingNotices={loadingMy}
            onProfileUpdated={(updated) => setProfile(updated)}
            onCreateNew={handleOpenCreate}
            onOpenNotice={openNoticeDetail}
            onOpenQr={setQrModalNotice}
            onEditNotice={(n) => {
              setEditingNotice(n);
              setView('create');
            }}
            onReloadNotices={async () => {
              await loadMyNotices(firebaseUser.uid);
              await loadPublic();
            }}
            onLogout={handleLogout}
          />
        )}

        {view === 'admin' && isAdmin && profile && (
          <AdminPanelView
            notices={adminNotices}
            loading={loadingAdmin}
            profile={profile}
            onOpenNotice={openNoticeDetail}
            onOpenQr={setQrModalNotice}
            onReload={async () => {
              await Promise.all([loadAdminNotices(), loadPublic()]);
            }}
          />
        )}
      </main>

      {/* Desktop Subtle Footer */}
      <footer className="hidden md:block border-t border-slate-200/80 bg-white">
        <div className="max-w-6xl mx-auto px-6 py-4 flex items-center justify-between text-xs text-slate-500">
          <span>تابلو · سرویس انتشار آنلاین اطلاعیه و کیوآر کد اختصاصی</span>
        </div>
      </footer>

      {/* Mobile Fixed Iconic Bottom Tab Bar (64px) */}
      <nav
        aria-label="ناوبری موبایل"
        className="md:hidden fixed bottom-0 left-0 right-0 z-40 bg-white/95 backdrop-blur-md border-t border-slate-200 pb-safe"
      >
        <div className={`grid ${isAdmin ? 'grid-cols-4' : 'grid-cols-3'} h-16 items-center`}>
          <button
            type="button"
            onClick={navigateHome}
            className={`min-h-[48px] flex flex-col items-center justify-center gap-0.5 ${
              view === 'home' ? 'text-indigo-600' : 'text-slate-500'
            }`}
          >
            <Home className="w-5 h-5" />
            <span className="text-[11px] font-semibold">تابلو</span>
          </button>

          <button
            type="button"
            onClick={handleOpenCreate}
            className={`min-h-[48px] flex flex-col items-center justify-center gap-0.5 ${
              view === 'create' ? 'text-indigo-600' : 'text-slate-500'
            }`}
          >
            <PlusCircle className="w-5 h-5" />
            <span className="text-[11px] font-semibold">ثبت اطلاعیه</span>
          </button>

          {firebaseUser ? (
            <button
              type="button"
              onClick={handleOpenProfile}
              className={`min-h-[48px] flex flex-col items-center justify-center gap-0.5 ${
                view === 'profile' ? 'text-indigo-600' : 'text-slate-500'
              }`}
            >
              <UserCircle2 className="w-5 h-5" />
              <span className="text-[11px] font-semibold">پروفایل</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={() => {
                setAuthMode('login');
                setAuthSheetOpen(true);
              }}
              className="min-h-[48px] flex flex-col items-center justify-center gap-0.5 text-slate-500"
            >
              <LogIn className="w-5 h-5" />
              <span className="text-[11px] font-semibold">ورود</span>
            </button>
          )}

          {isAdmin && (
            <button
              type="button"
              onClick={handleOpenAdmin}
              className={`min-h-[48px] flex flex-col items-center justify-center gap-0.5 ${
                view === 'admin' ? 'text-indigo-600' : 'text-slate-500'
              }`}
            >
              <ShieldCheck className="w-5 h-5" />
              <span className="text-[11px] font-semibold">پنل مدیر</span>
            </button>
          )}
        </div>
      </nav>

      {/* Modals / Sheets */}
      {authSheetOpen && (
        <AuthSheet
          isOpen={authSheetOpen}
          initialMode={authMode}
          firebaseUser={firebaseUser}
          profile={profile}
          onClose={() => setAuthSheetOpen(false)}
          onProfileSaved={(saved) => setProfile(saved)}
        />
      )}

      {qrModalNotice && (
        <QrModal notice={qrModalNotice} onClose={() => setQrModalNotice(null)} />
      )}
    </div>
  );
}
