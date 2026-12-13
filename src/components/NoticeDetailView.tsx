import {
  ArrowRight,
  Building2,
  Calendar,
  Download,
  ExternalLink,
  MapPin,
  Pencil,
  Phone,
  Pin,
  User,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { fetchNoticeMedia } from '../services/noticeService';
import { CATEGORY_META, type Notice } from '../types';
import { formatPersianDateTime, getSafeHref } from '../utils/formatters';
import { CategoryIcon, StatusIndicator } from './CategoryIcon';
import { QrCodePanel } from './QrCodePanel';

interface NoticeDetailViewProps {
  notice: Notice | null;
  loading: boolean;
  errorMsg?: string | null;
  currentUid?: string | null;
  isAdmin: boolean;
  onBack: () => void;
  onEditNotice?: (notice: Notice) => void;
  onOpenAdminPanel?: () => void;
}

export function NoticeDetailView({
  notice,
  loading,
  errorMsg,
  currentUid,
  isAdmin,
  onBack,
  onEditNotice,
  onOpenAdminPanel,
}: NoticeDetailViewProps) {
  const [imageUrl, setImageUrl] = useState<string | null>(null);
  const [loadingImage, setLoadingImage] = useState(false);

  useEffect(() => {
    if (!notice?.id || !notice.hasImage) {
      setImageUrl(null);
      return;
    }
    let cancelled = false;
    setLoadingImage(true);
    void fetchNoticeMedia(notice.id)
      .then((url) => {
        if (!cancelled) setImageUrl(url);
      })
      .catch(() => {
        if (!cancelled) setImageUrl(null);
      })
      .finally(() => {
        if (!cancelled) setLoadingImage(false);
      });
    return () => {
      cancelled = true;
    };
  }, [notice?.id, notice?.hasImage]);

  if (loading) {
    return (
      <div className="max-w-5xl mx-auto px-4 py-6 space-y-6">
        <div className="h-10 w-36 bg-slate-200 rounded-xl animate-pulse" />
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-7 bg-white border border-slate-200 rounded-2xl p-6 space-y-4">
            <div className="h-7 w-3/4 bg-slate-200 rounded-lg animate-pulse" />
            <div className="h-20 w-full bg-slate-100 rounded-xl animate-pulse" />
            <div className="h-44 w-full bg-slate-100 rounded-xl animate-pulse" />
          </div>
          <div className="lg:col-span-5 bg-white border border-slate-200 rounded-2xl p-6 h-96 animate-pulse" />
        </div>
      </div>
    );
  }

  if (errorMsg || !notice) {
    return (
      <div className="max-w-xl mx-auto px-4 py-12">
        <div className="bg-white border border-slate-200 rounded-2xl p-6 sm:p-8 text-center space-y-4">
          <h2 className="text-lg font-bold text-slate-900">اطلاعیه در دسترس نیست</h2>
          <p className="text-sm text-slate-600 leading-relaxed">
            {errorMsg ||
              'این اطلاعیه یافت نشد، حذف شده است یا هنوز توسط مدیر برای انتشار عمومی تایید نشده است.'}
          </p>
          <button
            type="button"
            onClick={onBack}
            className="min-h-[44px] px-5 py-2.5 rounded-xl bg-indigo-600 text-white text-sm font-semibold hover:bg-indigo-700 transition-colors inline-flex items-center gap-2"
          >
            <ArrowRight className="w-4 h-4" />
            بازگشت به تابلوی اطلاعیه‌ها
          </button>
        </div>
      </div>
    );
  }

  const categoryMeta = CATEGORY_META[notice.category] ?? CATEGORY_META.general;
  const safeHref = getSafeHref(notice.contactInfo);
  const canAuthorEdit =
    (currentUid === notice.authorId || isAdmin) && !!onEditNotice;

  return (
    <div className="max-w-5xl mx-auto px-4 py-5 sm:py-8 space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          onClick={onBack}
          className="min-h-[44px] px-3.5 py-2 rounded-xl bg-white border border-slate-200 text-sm font-medium text-slate-700 hover:bg-slate-50 transition-colors inline-flex items-center gap-2"
        >
          <ArrowRight className="w-4 h-4" />
          <span>بازگشت به تابلو</span>
        </button>

        <div className="flex items-center gap-2">
          {canAuthorEdit && (
            <button
              type="button"
              onClick={() => onEditNotice(notice)}
              className="min-h-[44px] px-4 py-2 rounded-xl bg-indigo-50 text-indigo-700 text-xs font-semibold hover:bg-indigo-100 transition-colors inline-flex items-center gap-1.5"
            >
              <Pencil className="w-4 h-4" />
              <span>ویرایش اطلاعیه</span>
            </button>
          )}
          {isAdmin && onOpenAdminPanel && (
            <button
              type="button"
              onClick={onOpenAdminPanel}
              className="min-h-[44px] px-4 py-2 rounded-xl bg-slate-900 text-white text-xs font-semibold hover:bg-slate-800 transition-colors inline-flex items-center gap-1.5"
            >
              <span>مدیریت در پنل مدیر</span>
            </button>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Main Notice Document */}
        <article className="lg:col-span-7 bg-white border border-slate-200 rounded-2xl p-5 sm:p-8 space-y-6">
          <header className="space-y-4">
            <div className="flex items-center justify-between gap-3 flex-wrap">
              <div className="flex items-center gap-3">
                <CategoryIcon category={notice.category} size="lg" />
                <div className="space-y-0.5">
                  <div className="flex items-center gap-2 text-xs text-slate-500">
                    <span className={`font-semibold ${categoryMeta.accentText}`}>
                      {categoryMeta.label}
                    </span>
                    {notice.isPinned && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="inline-flex items-center gap-1 text-indigo-600 font-semibold">
                          <Pin className="w-3.5 h-3.5" />
                          اطلاعیه ویژه
                        </span>
                      </>
                    )}
                  </div>
                  <p className="text-xs text-slate-400 tabular-nums">
                    شماره {notice.id} · ثبت شده در {formatPersianDateTime(notice.createdAt)}
                  </p>
                </div>
              </div>

              {(notice.status !== 'approved' ||
                currentUid === notice.authorId ||
                isAdmin) && <StatusIndicator status={notice.status} />}
            </div>

            <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900 leading-snug">
              {notice.title}
            </h1>
          </header>

          {notice.status === 'rejected' && notice.adminNote && (
            <div className="bg-rose-50 border border-rose-200 rounded-xl p-4 space-y-1">
              <p className="text-xs font-bold text-rose-800">توضیح مدیر سامانه:</p>
              <p className="text-sm text-rose-700 leading-relaxed">{notice.adminNote}</p>
            </div>
          )}

          {/* Uploaded Poster Image */}
          {notice.hasImage && (
            <div className="space-y-2.5">
              {loadingImage ? (
                <div className="h-72 w-full bg-slate-100 rounded-2xl animate-pulse" />
              ) : imageUrl ? (
                <div className="bg-slate-50 border border-slate-200 rounded-2xl p-3 space-y-2.5">
                  <img
                    src={imageUrl}
                    alt={notice.title}
                    className="w-full max-h-[600px] object-contain rounded-xl bg-white"
                  />
                  <div className="flex justify-end">
                    <a
                      href={imageUrl}
                      download={`notice-${notice.id}.jpg`}
                      className="min-h-[40px] px-3.5 py-1.5 rounded-xl bg-white border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-100 transition-colors inline-flex items-center gap-1.5"
                    >
                      <Download className="w-3.5 h-3.5 text-indigo-600" />
                      <span>دانلود تصویر اطلاعیه</span>
                    </a>
                  </div>
                </div>
              ) : null}
            </div>
          )}

          {/* Summary highlight */}
          <div className="bg-slate-50 border border-slate-200/80 rounded-xl p-4">
            <p className="text-sm sm:text-[15px] font-medium text-slate-700 leading-relaxed">
              {notice.summary}
            </p>
          </div>

          {/* Full notice prose */}
          <div className="text-[15px] sm:text-base text-slate-800 leading-8 whitespace-pre-line">
            {notice.body}
          </div>

          {/* Structured Metadata Grid */}
          <div className="pt-5 border-t border-slate-100 grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div className="flex items-start gap-2.5 text-sm">
              <User className="w-4 h-4 text-slate-400 mt-1 shrink-0" />
              <div>
                <p className="text-xs text-slate-400">منتشرکننده</p>
                <p className="font-semibold text-slate-800">{notice.authorName}</p>
              </div>
            </div>

            {notice.authorOrg && (
              <div className="flex items-start gap-2.5 text-sm">
                <Building2 className="w-4 h-4 text-slate-400 mt-1 shrink-0" />
                <div>
                  <p className="text-xs text-slate-400">مجموعه / سازمان</p>
                  <p className="font-semibold text-slate-800">{notice.authorOrg}</p>
                </div>
              </div>
            )}

            {notice.eventDate && (
              <div className="flex items-start gap-2.5 text-sm">
                <Calendar className="w-4 h-4 text-slate-400 mt-1 shrink-0" />
                <div>
                  <p className="text-xs text-slate-400">زمان / تاریخ</p>
                  <p className="font-semibold text-slate-800 tabular-nums">
                    {notice.eventDate}
                  </p>
                </div>
              </div>
            )}

            {notice.location && (
              <div className="flex items-start gap-2.5 text-sm">
                <MapPin className="w-4 h-4 text-slate-400 mt-1 shrink-0" />
                <div>
                  <p className="text-xs text-slate-400">مکان / نشانی</p>
                  <p className="font-semibold text-slate-800">{notice.location}</p>
                </div>
              </div>
            )}

            {notice.contactInfo && (
              <div className="flex items-start gap-2.5 text-sm sm:col-span-2">
                <Phone className="w-4 h-4 text-slate-400 mt-1 shrink-0" />
                <div className="min-w-0">
                  <p className="text-xs text-slate-400">راه‌ ارتباطی / لینک مرتبط</p>
                  {safeHref ? (
                    <a
                      href={safeHref}
                      target={safeHref.startsWith('http') ? '_blank' : undefined}
                      rel={safeHref.startsWith('http') ? 'noopener noreferrer' : undefined}
                      dir="ltr"
                      className="font-semibold text-indigo-600 hover:text-indigo-800 inline-flex items-center gap-1 break-all"
                    >
                      <span>{notice.contactInfo}</span>
                      <ExternalLink className="w-3.5 h-3.5 shrink-0" />
                    </a>
                  ) : (
                    <p className="font-semibold text-slate-800 break-words">
                      {notice.contactInfo}
                    </p>
                  )}
                </div>
              </div>
            )}
          </div>
        </article>

        {/* Dedicated QR & Share Studio */}
        <aside className="lg:col-span-5 lg:sticky lg:top-20">
          <QrCodePanel notice={notice} />
        </aside>
      </div>
    </div>
  );
}
