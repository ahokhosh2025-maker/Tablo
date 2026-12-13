import {
  AlertCircle,
  Check,
  Copy,
  Download,
  ImageDown,
  Send,
  Share2,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import type { Notice } from '../types';
import {
  downloadNoticeQrPoster,
  downloadRawQrPng,
  generateQrDataUrl,
  getNoticeShareUrl,
} from '../utils/qr';

interface QrCodePanelProps {
  notice: Notice;
}

export function QrCodePanel({ notice }: QrCodePanelProps) {
  const [qrSrc, setQrSrc] = useState<string>('');
  const [copied, setCopied] = useState(false);
  const [downloadingPoster, setDownloadingPoster] = useState(false);
  const [downloadingRaw, setDownloadingRaw] = useState(false);

  const shareUrl = getNoticeShareUrl(notice.id);

  useEffect(() => {
    let cancelled = false;
    void generateQrDataUrl(shareUrl, 340).then((url) => {
      if (!cancelled) setQrSrc(url);
    });
    return () => {
      cancelled = true;
    };
  }, [shareUrl]);

  async function handleCopyLink() {
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard fallback
    }
  }

  async function handleDownloadPoster() {
    setDownloadingPoster(true);
    try {
      await downloadNoticeQrPoster(notice);
    } finally {
      setDownloadingPoster(false);
    }
  }

  async function handleDownloadRaw() {
    setDownloadingRaw(true);
    try {
      await downloadRawQrPng(notice);
    } finally {
      setDownloadingRaw(false);
    }
  }

  async function handleNativeShare() {
    if (navigator.share) {
      try {
        await navigator.share({
          title: notice.title,
          text: `${notice.title}\n${notice.summary}`,
          url: shareUrl,
        });
      } catch {
        // Ignored
      }
    } else {
      await handleCopyLink();
    }
  }

  const telegramShareUrl = `https://t.me/share/url?url=${encodeURIComponent(
    shareUrl
  )}&text=${encodeURIComponent(notice.title)}`;
  const whatsappShareUrl = `https://wa.me/?text=${encodeURIComponent(
    `${notice.title}\n${shareUrl}`
  )}`;

  return (
    <div className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 space-y-5">
      <div className="space-y-1 text-center">
        <h3 className="text-base font-bold text-slate-900">
          کد QR اختصاصی و اشتراک‌گذاری
        </h3>
        <p className="text-xs text-slate-500">
          با اسکن این کد، صفحه اختصاصی همین اطلاعیه در موبایل باز می‌شود.
        </p>
      </div>

      {notice.status !== 'approved' && (
        <div className="bg-amber-50 border border-amber-200 rounded-xl p-3 flex items-start gap-2.5 text-xs text-amber-800 leading-relaxed">
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-amber-600" />
          <span>
            این اطلاعیه هنوز به صورت عمومی منتشر نشده است. لینک و کد QR پس از تایید مدیر برای همه کاربران فعال می‌شود.
          </span>
        </div>
      )}

      <div className="flex justify-center">
        <div className="p-4 bg-white border border-slate-200 rounded-2xl inline-flex flex-col items-center gap-2">
          {qrSrc ? (
            <img
              src={qrSrc}
              alt={`کد کیوآر اطلاعیه ${notice.title}`}
              className="w-48 h-48 sm:w-52 sm:h-52 object-contain"
              referrerPolicy="no-referrer"
            />
          ) : (
            <div className="w-48 h-48 sm:w-52 sm:h-52 bg-slate-100 rounded-xl animate-pulse" />
          )}
          <span className="font-mono-code text-[11px] text-slate-400 tracking-tight">
            {notice.id}
          </span>
        </div>
      </div>

      {/* Shareable URL Box */}
      <div className="space-y-2">
        <label className="block text-xs font-medium text-slate-600">
          لینک مستقیم اطلاعیه
        </label>
        <div className="flex items-center gap-2 bg-slate-50 border border-slate-200 rounded-xl p-1.5">
          <input
            type="text"
            readOnly
            dir="ltr"
            value={shareUrl}
            onFocus={(e) => e.currentTarget.select()}
            className="flex-1 min-w-0 bg-transparent px-2.5 text-xs font-mono-code text-slate-700 focus:outline-none"
          />
          <button
            type="button"
            onClick={handleCopyLink}
            className="min-h-[40px] px-3.5 rounded-lg bg-white border border-slate-200 text-xs font-semibold text-slate-800 hover:bg-slate-100 transition-colors inline-flex items-center gap-1.5 shrink-0 whitespace-nowrap"
          >
            {copied ? (
              <>
                <Check className="w-3.5 h-3.5 text-emerald-600" />
                <span className="text-emerald-700">کپی شد</span>
              </>
            ) : (
              <>
                <Copy className="w-3.5 h-3.5" />
                <span>کپی لینک</span>
              </>
            )}
          </button>
        </div>
      </div>

      {/* Download Buttons */}
      <div className="space-y-2.5">
        <button
          type="button"
          onClick={handleDownloadPoster}
          disabled={downloadingPoster}
          className="w-full min-h-[46px] px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-semibold transition-colors inline-flex items-center justify-center gap-2 disabled:opacity-60"
        >
          <ImageDown className="w-4 h-4" />
          {downloadingPoster
            ? 'در حال آماده‌سازی تصویر...'
            : 'دانلود پوستر آماده چاپ با کیوآر کد'}
        </button>

        <button
          type="button"
          onClick={handleDownloadRaw}
          disabled={downloadingRaw}
          className="w-full min-h-[44px] px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-semibold transition-colors inline-flex items-center justify-center gap-2 disabled:opacity-60"
        >
          <Download className="w-4 h-4" />
          {downloadingRaw ? 'در حال دانلود...' : 'دانلود تصویر خام کیوآر کد (PNG)'}
        </button>
      </div>

      {/* Social Share Row */}
      <div className="pt-3 border-t border-slate-100 grid grid-cols-3 gap-2">
        <button
          type="button"
          onClick={handleNativeShare}
          className="min-h-[44px] px-2 rounded-xl border border-slate-200 text-xs font-medium text-slate-700 hover:bg-slate-50 transition-colors inline-flex items-center justify-center gap-1.5 whitespace-nowrap"
        >
          <Share2 className="w-3.5 h-3.5 text-indigo-600" />
          اشتراک‌گذاری
        </button>
        <a
          href={telegramShareUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="min-h-[44px] px-2 rounded-xl border border-slate-200 text-xs font-medium text-slate-700 hover:bg-slate-50 transition-colors inline-flex items-center justify-center gap-1.5 whitespace-nowrap"
        >
          <Send className="w-3.5 h-3.5 text-sky-600" />
          تلگرام
        </a>
        <a
          href={whatsappShareUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="min-h-[44px] px-2 rounded-xl border border-slate-200 text-xs font-medium text-slate-700 hover:bg-slate-50 transition-colors inline-flex items-center justify-center gap-1.5 whitespace-nowrap"
        >
          <Share2 className="w-3.5 h-3.5 text-emerald-600" />
          واتساپ
        </a>
      </div>
    </div>
  );
}
