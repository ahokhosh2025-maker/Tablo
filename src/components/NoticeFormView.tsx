import {
  AlignRight,
  ArrowRight,
  Calendar,
  CheckCircle2,
  FileText,
  ImagePlus,
  MapPin,
  Phone,
  RefreshCw,
  Send,
  Trash2,
  Type,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import {
  createNotice,
  fetchNoticeMedia,
  updateNoticeByAuthor,
} from '../services/noticeService';
import {
  CATEGORY_META,
  FIELD_LIMITS,
  type Notice,
  type NoticeCategory,
  type NoticeFormInput,
  type UserProfile,
} from '../types';
import { compressNoticeImage } from '../utils/imageCompress';
import { CategoryIcon } from './CategoryIcon';

interface NoticeFormViewProps {
  profile: UserProfile;
  isAdmin: boolean;
  editingNotice?: Notice | null;
  onCancel: () => void;
  onSuccess: (noticeId: string, createdDirectly: boolean) => void;
}

const CATEGORIES: NoticeCategory[] = [
  'general',
  'event',
  'urgent',
  'education',
  'business',
  'community',
];

export function NoticeFormView({
  profile,
  isAdmin,
  editingNotice,
  onCancel,
  onSuccess,
}: NoticeFormViewProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [form, setForm] = useState<NoticeFormInput>({
    title: editingNotice?.title || '',
    summary: editingNotice?.summary || '',
    body: editingNotice?.body || '',
    category: editingNotice?.category || 'general',
    location: editingNotice?.location || '',
    eventDate: editingNotice?.eventDate || '',
    contactInfo: editingNotice?.contactInfo || '',
    imageDataUrl: null,
    removeExistingImage: false,
  });
  const [existingImageUrl, setExistingImageUrl] = useState<string | null>(null);
  const [processingImage, setProcessingImage] = useState(false);
  const [publishDirectly, setPublishDirectly] = useState(isAdmin && !editingNotice);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!editingNotice?.hasImage) {
      setExistingImageUrl(null);
      return;
    }
    let cancelled = false;
    void fetchNoticeMedia(editingNotice.id)
      .then((url) => {
        if (!cancelled) setExistingImageUrl(url);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [editingNotice?.id, editingNotice?.hasImage]);

  const previewUrl =
    form.imageDataUrl || (!form.removeExistingImage ? existingImageUrl : null);

  async function handleFileSelected(file?: File | null) {
    if (!file) return;
    setError(null);
    setProcessingImage(true);
    try {
      const compressed = await compressNoticeImage(file);
      setForm((f) => ({
        ...f,
        imageDataUrl: compressed,
        removeExistingImage: false,
      }));
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'خطا در پردازش تصویر انتخاب‌شده.'
      );
    } finally {
      setProcessingImage(false);
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    }
  }

  function handleRemoveImage() {
    setForm((f) => ({
      ...f,
      imageDataUrl: null,
      removeExistingImage: true,
    }));
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    if (form.title.trim().length > FIELD_LIMITS.titleMax) {
      setError(`عنوان نباید بیش از ${FIELD_LIMITS.titleMax} کاراکتر باشد.`);
      return;
    }
    if (form.summary.trim().length > FIELD_LIMITS.summaryMax) {
      setError(`خلاصه نباید بیش از ${FIELD_LIMITS.summaryMax} کاراکتر باشد.`);
      return;
    }
    if (form.body.trim().length > FIELD_LIMITS.bodyMax) {
      setError(`متن کامل نباید بیش از ${FIELD_LIMITS.bodyMax} کاراکتر باشد.`);
      return;
    }

    setSubmitting(true);
    try {
      if (editingNotice) {
        await updateNoticeByAuthor(editingNotice, form, isAdmin);
        onSuccess(editingNotice.id, isAdmin && editingNotice.status === 'approved');
      } else {
        const created = await createNotice(form, profile, isAdmin && publishDirectly);
        onSuccess(created.id, isAdmin && publishDirectly);
      }
    } catch {
      setError('خطا در ثبت اطلاعیه. لطفاً دوباره تلاش کنید.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="max-w-3xl mx-auto px-4 py-5 sm:py-8 space-y-5">
      <div className="flex items-center justify-between gap-3">
        <button
          type="button"
          onClick={onCancel}
          className="min-h-[44px] px-3.5 py-2 rounded-xl bg-white border border-slate-200 text-sm font-medium text-slate-700 hover:bg-slate-50 transition-colors inline-flex items-center gap-2"
        >
          <ArrowRight className="w-4 h-4" />
          <span>بازگشت</span>
        </button>

        <h1 className="text-lg sm:text-xl font-bold text-slate-900">
          {editingNotice ? 'ویرایش اطلاعیه' : 'ثبت اطلاعیه جدید'}
        </h1>
      </div>

      <form
        onSubmit={handleSubmit}
        noValidate
        className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-7 space-y-6"
      >
        {/* Optional Image / Poster Upload Zone */}
        <div className="space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <label className="text-sm font-bold text-slate-900 inline-flex items-center gap-2">
              <ImagePlus className="w-4 h-4 text-indigo-600" />
              <span>بارگذاری تصویر یا پوستر آماده (اختیاری)</span>
            </label>
            <span className="text-xs text-slate-500">
              مناسب اطلاعیه‌های آماده تصویری
            </span>
          </div>

          <input
            ref={fileInputRef}
            type="file"
            accept="image/jpeg,image/png,image/webp"
            onChange={(e) => handleFileSelected(e.target.files?.[0])}
            className="hidden"
          />

          {previewUrl ? (
            <div className="bg-slate-50 border border-slate-200 rounded-2xl p-3 sm:p-4 space-y-3">
              <div className="overflow-hidden rounded-xl bg-white border border-slate-200 max-h-96 flex items-center justify-center">
                <img
                  src={previewUrl}
                  alt="پیش‌نمایش تصویر اطلاعیه"
                  className="max-h-96 w-auto object-contain"
                />
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-medium text-emerald-700 inline-flex items-center gap-1.5">
                  <CheckCircle2 className="w-4 h-4" />
                  تصویر آماده شد؛ تکمیل فیلدهای متنی پایین کاملاً اختیاری است.
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="min-h-[40px] px-3 rounded-xl bg-white border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-100 inline-flex items-center gap-1.5"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                    تغییر تصویر
                  </button>
                  <button
                    type="button"
                    onClick={handleRemoveImage}
                    className="min-h-[40px] px-3 rounded-xl bg-rose-50 text-rose-700 text-xs font-semibold hover:bg-rose-100 inline-flex items-center gap-1.5"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    حذف تصویر
                  </button>
                </div>
              </div>
            </div>
          ) : (
            <button
              type="button"
              disabled={processingImage}
              onClick={() => fileInputRef.current?.click()}
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => {
                e.preventDefault();
                void handleFileSelected(e.dataTransfer.files?.[0]);
              }}
              className="w-full min-h-[120px] rounded-2xl border-2 border-dashed border-slate-300 hover:border-indigo-400 bg-slate-50/70 hover:bg-indigo-50/40 transition-colors p-5 flex flex-col items-center justify-center gap-2 text-center"
            >
              <div className="w-11 h-11 rounded-2xl bg-white border border-slate-200 text-indigo-600 flex items-center justify-center">
                <ImagePlus className="w-5 h-5" />
              </div>
              <p className="text-sm font-semibold text-slate-800">
                {processingImage
                  ? 'در حال بهینه‌سازی تصویر...'
                  : 'برای انتخاب عکس اطلاعیه ضربه بزنید یا فایل را اینجا رها کنید'}
              </p>
              <p className="text-xs text-slate-500">
                اگر تصویر را آپلود کنید، بدون پر کردن فرم هم می‌توانید اطلاعیه را ثبت کنید.
              </p>
            </button>
          )}
        </div>

        {/* Category Selector */}
        <div className="space-y-2.5 pt-2 border-t border-slate-100">
          <label className="block text-sm font-semibold text-slate-800">
            دسته‌بندی (پیش‌فرض: عمومی)
          </label>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
            {CATEGORIES.map((cat) => {
              const meta = CATEGORY_META[cat];
              const selected = form.category === cat;
              return (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setForm((f) => ({ ...f, category: cat }))}
                  className={`min-h-[52px] p-2.5 rounded-xl border text-right flex items-center gap-2.5 transition-colors ${
                    selected
                      ? 'border-indigo-600 bg-indigo-50/70 text-indigo-900'
                      : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  <CategoryIcon category={cat} size="sm" />
                  <span className="text-xs font-semibold truncate">{meta.shortLabel}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Optional Text Fields with Clear Defaults */}
        <div className="space-y-4">
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-xs">
              <label className="font-semibold text-slate-800">
                عنوان اطلاعیه (اختیاری)
              </label>
              <span className="text-slate-400 tabular-nums">
                {form.title.trim().length} / {FIELD_LIMITS.titleMax}
              </span>
            </div>
            <div className="relative">
              <Type className="w-4 h-4 text-slate-400 absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                maxLength={FIELD_LIMITS.titleMax}
                value={form.title}
                onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))}
                placeholder={
                  previewUrl
                    ? 'در صورت خالی بودن: عنوان پیش‌فرض تصویری درج می‌شود'
                    : 'در صورت خالی بودن، عنوان پیش‌فرض دسته‌بندی ثبت می‌شود'
                }
                className="w-full min-h-[46px] pr-10 pl-3.5 rounded-xl border border-slate-300 text-sm text-slate-900 focus:outline-none focus:border-indigo-600"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-xs">
              <label className="font-semibold text-slate-800">
                خلاصه کوتاه (اختیاری)
              </label>
              <span className="text-slate-400 tabular-nums">
                {form.summary.trim().length} / {FIELD_LIMITS.summaryMax}
              </span>
            </div>
            <div className="relative">
              <AlignRight className="w-4 h-4 text-slate-400 absolute right-3.5 top-3.5 pointer-events-none" />
              <textarea
                rows={2}
                maxLength={FIELD_LIMITS.summaryMax}
                value={form.summary}
                onChange={(e) => setForm((f) => ({ ...f, summary: e.target.value }))}
                placeholder="اختیاری — توضیح کوتاه در صورت نیاز..."
                className="w-full pr-10 pl-3.5 py-3 rounded-xl border border-slate-300 text-sm text-slate-900 focus:outline-none focus:border-indigo-600 leading-relaxed"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-xs">
              <label className="font-semibold text-slate-800">
                متن کامل اطلاعیه (اختیاری)
              </label>
              <span className="text-slate-400 tabular-nums">
                {form.body.trim().length} / {FIELD_LIMITS.bodyMax}
              </span>
            </div>
            <div className="relative">
              <FileText className="w-4 h-4 text-slate-400 absolute right-3.5 top-3.5 pointer-events-none" />
              <textarea
                rows={5}
                maxLength={FIELD_LIMITS.bodyMax}
                value={form.body}
                onChange={(e) => setForm((f) => ({ ...f, body: e.target.value }))}
                placeholder="اختیاری — جزئیات تکمیلی، شرایط یا توضیحات بیشتر..."
                className="w-full pr-10 pl-3.5 py-3 rounded-xl border border-slate-300 text-sm text-slate-900 focus:outline-none focus:border-indigo-600 leading-7"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-slate-800">
                تاریخ و ساعت (اختیاری)
              </label>
              <div className="relative">
                <Calendar className="w-4 h-4 text-slate-400 absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  maxLength={FIELD_LIMITS.eventDateMax}
                  value={form.eventDate}
                  onChange={(e) => setForm((f) => ({ ...f, eventDate: e.target.value }))}
                  placeholder="مثلاً: شنبه ۲۵ دی · ساعت ۱۰"
                  className="w-full min-h-[46px] pr-10 pl-3.5 rounded-xl border border-slate-300 text-sm text-slate-900 focus:outline-none focus:border-indigo-600"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-slate-800">
                مکان یا نشانی (اختیاری)
              </label>
              <div className="relative">
                <MapPin className="w-4 h-4 text-slate-400 absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  maxLength={FIELD_LIMITS.locationMax}
                  value={form.location}
                  onChange={(e) => setForm((f) => ({ ...f, location: e.target.value }))}
                  placeholder="مثلاً: ساختمان مرکزی، طبقه اول"
                  className="w-full min-h-[46px] pr-10 pl-3.5 rounded-xl border border-slate-300 text-sm text-slate-900 focus:outline-none focus:border-indigo-600"
                />
              </div>
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="block text-xs font-semibold text-slate-800">
              شماره تماس یا لینک مرتبط (اختیاری)
            </label>
            <div className="relative">
              <Phone className="w-4 h-4 text-slate-400 absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                maxLength={FIELD_LIMITS.contactInfoMax}
                value={form.contactInfo}
                onChange={(e) => setForm((f) => ({ ...f, contactInfo: e.target.value }))}
                placeholder="مثلاً: https://example.ir یا 09120000000"
                className="w-full min-h-[46px] pr-10 pl-3.5 rounded-xl border border-slate-300 text-sm text-slate-900 focus:outline-none focus:border-indigo-600"
              />
            </div>
          </div>
        </div>

        {isAdmin && !editingNotice && (
          <label className="flex items-center gap-3 p-3.5 rounded-xl bg-slate-50 border border-slate-200 cursor-pointer">
            <input
              type="checkbox"
              checked={publishDirectly}
              onChange={(e) => setPublishDirectly(e.target.checked)}
              className="w-4 h-4 accent-indigo-600"
            />
            <span className="text-xs sm:text-sm font-medium text-slate-800">
              انتشار مستقیم و فوری (دسترسی مدیر)
            </span>
          </label>
        )}

        {editingNotice && !isAdmin && editingNotice.status === 'approved' && (
          <div className="bg-amber-50 border border-amber-200 rounded-xl p-3.5 text-xs text-amber-800 leading-relaxed">
            پس از ویرایش اطلاعیه منتشرشده، وضعیت آن برای بررسی مجدد مدیر به «در انتظار تایید» تغییر می‌کند.
          </div>
        )}

        {error && (
          <div className="bg-rose-50 border border-rose-200 rounded-xl p-3.5 text-xs text-rose-700">
            {error}
          </div>
        )}

        <button
          type="submit"
          disabled={submitting || processingImage}
          className="w-full min-h-[48px] px-5 py-3 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-semibold transition-colors inline-flex items-center justify-center gap-2 disabled:opacity-60"
        >
          <Send className="w-4 h-4" />
          {submitting
            ? 'در حال ثبت...'
            : editingNotice
              ? 'ذخیره تغییرات اطلاعیه'
              : 'ثبت اطلاعیه و دریافت کد QR'}
        </button>
      </form>
    </div>
  );
}
