import type { User as FirebaseUser } from 'firebase/auth';
import {
  Building2,
  CheckCircle2,
  Eye,
  EyeOff,
  KeyRound,
  Lock,
  LogIn,
  Mail,
  ShieldCheck,
  User,
  UserPlus,
  X,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import {
  loginWithEmailPassword,
  registerWithEmailPassword,
  sendPasswordReset,
  signInWithGooglePopup,
} from '../firebase';
import { createUserProfile } from '../services/noticeService';
import { FIELD_LIMITS, type UserProfile } from '../types';

interface AuthSheetProps {
  isOpen: boolean;
  initialMode?: 'login' | 'register';
  firebaseUser: FirebaseUser | null;
  profile: UserProfile | null;
  onClose: () => void;
  onProfileSaved: (profile: UserProfile) => void;
}

function mapAuthError(err: unknown): string {
  const code =
    typeof err === 'object' && err !== null && 'code' in err
      ? String((err as { code?: string }).code)
      : '';
  const msg = err instanceof Error ? err.message : '';

  if (code.includes('operation-not-allowed') || msg.includes('operation-not-allowed')) {
    return 'ورود با ایمیل و رمز عبور هنوز در کنسول Firebase فعال نشده است. از بخش Authentication > Sign-in method در کنسول فایربیس گزینه Email/Password را فعال کنید، یا فعلاً از دکمه گوگل استفاده نمایید.';
  }
  if (code.includes('email-already-in-use')) {
    return 'این ایمیل قبلاً ثبت‌نام شده است. لطفاً از تب «ورود» وارد شوید.';
  }
  if (code.includes('invalid-credential') || code.includes('wrong-password') || code.includes('user-not-found')) {
    return 'ایمیل یا رمز عبور اشتباه است.';
  }
  if (code.includes('weak-password')) {
    return 'رمز عبور باید حداقل ۶ کاراکتر باشد.';
  }
  if (code.includes('invalid-email')) {
    return 'فرمت ایمیل وارد شده صحیح نیست.';
  }
  if (code.includes('too-many-requests')) {
    return 'تعداد تلاش‌های ناموفق زیاد بوده است. لطفاً کمی بعد دوباره تلاش کنید.';
  }
  if (msg.includes('popup-closed-by-user')) {
    return 'پنجره ورود گوگل بسته شد. لطفاً دوباره تلاش کنید.';
  }
  if (msg.includes('popup-blocked')) {
    return 'مرورگر پنجره بازشو (Popup) را مسدود کرده است. لطفاً اجازه باز شدن پنجره را بدهید.';
  }
  return 'خطا در احراز هویت. لطفاً اطلاعات را بررسی کرده و دوباره تلاش کنید.';
}

export function AuthSheet({
  isOpen,
  initialMode = 'login',
  firebaseUser,
  profile,
  onClose,
  onProfileSaved,
}: AuthSheetProps) {
  const [tab, setTab] = useState<'login' | 'register' | 'reset'>(initialMode);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  const [displayName, setDisplayName] = useState(
    profile?.displayName || firebaseUser?.displayName || ''
  );
  const [organization, setOrganization] = useState(profile?.organization || '');

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [infoMsg, setInfoMsg] = useState<string | null>(null);

  useEffect(() => {
    setTab(initialMode);
    setDisplayName(profile?.displayName || firebaseUser?.displayName || '');
    setOrganization(profile?.organization || '');
    setError(null);
    setInfoMsg(null);
  }, [initialMode, firebaseUser?.uid, firebaseUser?.displayName, profile, isOpen]);

  useEffect(() => {
    if (isOpen && firebaseUser && profile) {
      onClose();
    }
  }, [isOpen, firebaseUser, profile, onClose]);

  if (!isOpen) return null;

  const needsProfileCompletion = !!firebaseUser && !profile;

  async function handleGoogleAuth() {
    setError(null);
    setInfoMsg(null);
    setLoading(true);
    try {
      const cred = await signInWithGooglePopup();
      if (!displayName && cred.user.displayName) {
        setDisplayName(cred.user.displayName.slice(0, FIELD_LIMITS.displayNameMax));
      }
    } catch (err) {
      setError(mapAuthError(err));
    } finally {
      setLoading(false);
    }
  }

  async function handleEmailSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setInfoMsg(null);

    if (tab === 'reset') {
      if (!email.trim().includes('@')) {
        setError('لطفاً ایمیل خود را وارد کنید.');
        return;
      }
      setLoading(true);
      try {
        await sendPasswordReset(email);
        setInfoMsg('لینک بازیابی رمز عبور به ایمیل شما ارسال شد.');
      } catch (err) {
        setError(mapAuthError(err));
      } finally {
        setLoading(false);
      }
      return;
    }

    if (!email.trim().includes('@')) {
      setError('لطفاً یک ایمیل معتبر وارد کنید.');
      return;
    }
    if (password.length < 6) {
      setError('رمز عبور باید حداقل ۶ کاراکتر باشد.');
      return;
    }

    setLoading(true);
    try {
      if (tab === 'login') {
        await loginWithEmailPassword(email, password);
      } else {
        const cleanName = displayName.trim() || email.split('@')[0] || 'کاربر تابلو';
        const cred = await registerWithEmailPassword(email, password, cleanName);
        const created = await createUserProfile(
          cred.user.uid,
          cred.user.email || email.trim(),
          cleanName,
          organization.trim(),
          '',
          '',
          cred.user.emailVerified
        );
        onProfileSaved(created);
        onClose();
      }
    } catch (err) {
      setError(mapAuthError(err));
    } finally {
      setLoading(false);
    }
  }

  async function handleCompleteGoogleProfile(e: React.FormEvent) {
    e.preventDefault();
    if (!firebaseUser) return;

    const cleanName = displayName.trim() || 'کاربر تابلو';
    if (cleanName.length < FIELD_LIMITS.displayNameMin) {
      setError('نام نمایشی باید حداقل ۲ کاراکتر باشد.');
      return;
    }

    setError(null);
    setLoading(true);
    try {
      const created = await createUserProfile(
        firebaseUser.uid,
        firebaseUser.email || '',
        cleanName,
        organization.trim(),
        '',
        '',
        firebaseUser.emailVerified
      );
      onProfileSaved(created);
      onClose();
    } catch {
      setError('خطا در ذخیره اطلاعات حساب کاربری.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/50 backdrop-blur-sm p-0 sm:p-4"
      onClick={needsProfileCompletion ? undefined : onClose}
    >
      <div
        className="w-full sm:max-w-md bg-white rounded-t-3xl sm:rounded-2xl border border-slate-200 p-5 sm:p-6 space-y-5 max-h-[92vh] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="w-10 h-1.5 bg-slate-200 rounded-full mx-auto sm:hidden" />

        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center">
              {needsProfileCompletion ? (
                <UserPlus className="w-5 h-5" />
              ) : tab === 'register' ? (
                <UserPlus className="w-5 h-5" />
              ) : tab === 'reset' ? (
                <KeyRound className="w-5 h-5" />
              ) : (
                <LogIn className="w-5 h-5" />
              )}
            </div>
            <h2 className="text-lg font-bold text-slate-900">
              {needsProfileCompletion
                ? 'تکمیل ثبت‌نام'
                : tab === 'register'
                  ? 'ایجاد حساب کاربری'
                  : tab === 'reset'
                    ? 'بازیابی رمز عبور'
                    : 'ورود به حساب کاربری'}
            </h2>
          </div>

          {!needsProfileCompletion && (
            <button
              type="button"
              onClick={onClose}
              aria-label="بستن"
              className="min-h-[44px] min-w-[44px] rounded-xl text-slate-500 hover:bg-slate-100 flex items-center justify-center"
            >
              <X className="w-5 h-5" />
            </button>
          )}
        </div>

        {!firebaseUser ? (
          <div className="space-y-4">
            {tab !== 'reset' && (
              <div className="grid grid-cols-2 gap-1 p-1 bg-slate-100 rounded-xl">
                <button
                  type="button"
                  onClick={() => {
                    setTab('login');
                    setError(null);
                    setInfoMsg(null);
                  }}
                  className={`min-h-[44px] rounded-lg text-sm font-semibold transition-colors inline-flex items-center justify-center gap-1.5 ${
                    tab === 'login'
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <LogIn className="w-4 h-4" />
                  ورود
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setTab('register');
                    setError(null);
                    setInfoMsg(null);
                  }}
                  className={`min-h-[44px] rounded-lg text-sm font-semibold transition-colors inline-flex items-center justify-center gap-1.5 ${
                    tab === 'register'
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <UserPlus className="w-4 h-4" />
                  ثبت‌نام
                </button>
              </div>
            )}

            {/* Email & Password Form */}
            <form onSubmit={handleEmailSubmit} className="space-y-3.5">
              {tab === 'register' && (
                <>
                  <div className="space-y-1">
                    <label className="block text-xs font-semibold text-slate-700">
                      نام و نام خانوادگی
                    </label>
                    <div className="relative">
                      <User className="w-4 h-4 text-slate-400 absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        type="text"
                        maxLength={FIELD_LIMITS.displayNameMax}
                        value={displayName}
                        onChange={(e) => setDisplayName(e.target.value)}
                        placeholder="مثلاً: علی رضایی"
                        className="w-full min-h-[46px] pr-10 pl-3.5 rounded-xl border border-slate-300 text-sm text-slate-900 focus:outline-none focus:border-indigo-600"
                      />
                    </div>
                  </div>

                  <div className="space-y-1">
                    <label className="block text-xs font-semibold text-slate-700">
                      نام مجموعه / سازمان (اختیاری)
                    </label>
                    <div className="relative">
                      <Building2 className="w-4 h-4 text-slate-400 absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        type="text"
                        maxLength={FIELD_LIMITS.organizationMax}
                        value={organization}
                        onChange={(e) => setOrganization(e.target.value)}
                        placeholder="مثلاً: آموزشگاه اندیشه"
                        className="w-full min-h-[46px] pr-10 pl-3.5 rounded-xl border border-slate-300 text-sm text-slate-900 focus:outline-none focus:border-indigo-600"
                      />
                    </div>
                  </div>
                </>
              )}

              <div className="space-y-1">
                <label className="block text-xs font-semibold text-slate-700">
                  ایمیل
                </label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-slate-400 absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="email"
                    dir="ltr"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="name@example.com"
                    className="w-full min-h-[46px] pr-10 pl-3.5 rounded-xl border border-slate-300 text-sm text-slate-900 focus:outline-none focus:border-indigo-600"
                  />
                </div>
              </div>

              {tab !== 'reset' && (
                <div className="space-y-1">
                  <div className="flex items-center justify-between">
                    <label className="block text-xs font-semibold text-slate-700">
                      رمز عبور
                    </label>
                    {tab === 'login' && (
                      <button
                        type="button"
                        onClick={() => {
                          setTab('reset');
                          setError(null);
                          setInfoMsg(null);
                        }}
                        className="text-xs font-medium text-indigo-600 hover:text-indigo-800"
                      >
                        فراموشی رمز؟
                      </button>
                    )}
                  </div>
                  <div className="relative">
                    <Lock className="w-4 h-4 text-slate-400 absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type={showPassword ? 'text' : 'password'}
                      dir="ltr"
                      required
                      minLength={6}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="••••••••"
                      className="w-full min-h-[46px] pr-10 pl-11 rounded-xl border border-slate-300 text-sm text-slate-900 focus:outline-none focus:border-indigo-600"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((s) => !s)}
                      aria-label={showPassword ? 'مخفی کردن رمز' : 'نمایش رمز'}
                      className="absolute left-1.5 top-1/2 -translate-y-1/2 min-h-[38px] min-w-[38px] flex items-center justify-center text-slate-400 hover:text-slate-700"
                    >
                      {showPassword ? (
                        <EyeOff className="w-4 h-4" />
                      ) : (
                        <Eye className="w-4 h-4" />
                      )}
                    </button>
                  </div>
                </div>
              )}

              {error && (
                <div className="bg-rose-50 border border-rose-200 rounded-xl p-3 text-xs text-rose-700 leading-relaxed">
                  {error}
                </div>
              )}

              {infoMsg && (
                <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-3 text-xs text-emerald-700 leading-relaxed">
                  {infoMsg}
                </div>
              )}

              <button
                type="submit"
                disabled={loading}
                className="w-full min-h-[48px] px-4 py-3 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-semibold transition-colors disabled:opacity-60"
              >
                {loading
                  ? 'لطفاً صبر کنید...'
                  : tab === 'login'
                    ? 'ورود با ایمیل'
                    : tab === 'register'
                      ? 'ثبت‌نام و ساخت حساب'
                      : 'ارسال لینک بازیابی'}
              </button>

              {tab === 'reset' && (
                <button
                  type="button"
                  onClick={() => {
                    setTab('login');
                    setError(null);
                    setInfoMsg(null);
                  }}
                  className="w-full min-h-[44px] rounded-xl text-xs font-semibold text-slate-600 hover:bg-slate-100 transition-colors"
                >
                  بازگشت به صفحه ورود
                </button>
              )}
            </form>

            {tab !== 'reset' && (
              <>
                <div className="relative flex items-center py-1">
                  <div className="flex-grow border-t border-slate-200" />
                  <span className="shrink mx-3 text-xs text-slate-400">
                    یا ادامه با
                  </span>
                  <div className="flex-grow border-t border-slate-200" />
                </div>

                <button
                  type="button"
                  onClick={handleGoogleAuth}
                  disabled={loading}
                  className="w-full min-h-[48px] px-4 py-3 rounded-xl bg-white border border-slate-300 hover:bg-slate-50 text-slate-800 text-sm font-semibold transition-colors flex items-center justify-center gap-2.5 disabled:opacity-60"
                >
                  <ShieldCheck className="w-5 h-5 text-indigo-600" />
                  <span>
                    {tab === 'login'
                      ? 'ورود سریع با حساب گوگل'
                      : 'ثبت‌نام سریع با حساب گوگل'}
                  </span>
                </button>
              </>
            )}
          </div>
        ) : (
          <form onSubmit={handleCompleteGoogleProfile} className="space-y-4">
            <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-3 flex items-center gap-2.5 text-xs text-emerald-800">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
              <span className="truncate" dir="ltr">
                {firebaseUser.email}
              </span>
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-slate-700">
                نام و نام خانوادگی (نمایش در اطلاعیه‌ها)
              </label>
              <div className="relative">
                <User className="w-4 h-4 text-slate-400 absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  maxLength={FIELD_LIMITS.displayNameMax}
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  placeholder="مثلاً: علی رضایی"
                  className="w-full min-h-[46px] pr-10 pl-3.5 rounded-xl border border-slate-300 text-sm text-slate-900 focus:outline-none focus:border-indigo-600"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-slate-700">
                نام سازمان، آموزشگاه یا کسب‌وکار (اختیاری)
              </label>
              <div className="relative">
                <Building2 className="w-4 h-4 text-slate-400 absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  maxLength={FIELD_LIMITS.organizationMax}
                  value={organization}
                  onChange={(e) => setOrganization(e.target.value)}
                  placeholder="مثلاً: روابط عمومی مجتمع دانش"
                  className="w-full min-h-[46px] pr-10 pl-3.5 rounded-xl border border-slate-300 text-sm text-slate-900 focus:outline-none focus:border-indigo-600"
                />
              </div>
            </div>

            {error && (
              <div className="bg-rose-50 border border-rose-200 rounded-xl p-3 text-xs text-rose-700">
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full min-h-[48px] px-4 py-3 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-semibold transition-colors disabled:opacity-60"
            >
              {loading ? 'در حال ذخیره...' : 'تکمیل ثبت‌نام و ورود'}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
