import { Check, Copy, Image as ImageIcon, MapPin, Pin, QrCode, Share2 } from 'lucide-react';
import { useState } from 'react';
import { CATEGORY_META, type Notice } from '../types';
import { formatPersianDate } from '../utils/formatters';
import { getNoticeShareUrl } from '../utils/qr';
import { CategoryIcon, StatusIndicator } from './CategoryIcon';

interface NoticeCardProps {
  notice: Notice;
  showStatus?: boolean;
  onOpenNotice: (notice: Notice) => void;
  onOpenQrModal: (notice: Notice) => void;
}

export function NoticeCard({
  notice,
  showStatus = false,
  onOpenNotice,
  onOpenQrModal,
}: NoticeCardProps) {
  const [copied, setCopied] = useState(false);
  const categoryMeta = CATEGORY_META[notice.category] ?? CATEGORY_META.general;
  const shareUrl = getNoticeShareUrl(notice.id);

  async function handleCopy(e: React.MouseEvent) {
    e.stopPropagation();
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Fallback ignored if clipboard blocked
    }
  }

  async function handleShare(e: React.MouseEvent) {
    e.stopPropagation();
    if (navigator.share) {
      try {
        await navigator.share({
          title: notice.title,
          text: notice.summary,
          url: shareUrl,
        });
        return;
      } catch {
        // User canceled or unsupported
      }
    }
    onOpenQrModal(notice);
  }

  return (
    <article
      onClick={() => onOpenNotice(notice)}
      className="group bg-white border border-slate-200/90 rounded-2xl p-4 sm:p-5 flex flex-col justify-between gap-4 hover:border-indigo-300 transition-colors cursor-pointer"
    >
      <div className="space-y-3">
        <div className="flex items-start gap-3">
          <CategoryIcon category={notice.category} />
          <div className="min-w-0 flex-1 space-y-1">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-xs text-slate-500 min-w-0">
                <span className={`font-semibold ${categoryMeta.accentText} truncate`}>
                  {categoryMeta.label}
                </span>
                {notice.hasImage && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="inline-flex items-center gap-1 text-slate-600 font-medium shrink-0">
                      <ImageIcon className="w-3.5 h-3.5 text-indigo-500" />
                      تصویری
                    </span>
                  </>
                )}
                {notice.isPinned && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="inline-flex items-center gap-1 text-indigo-600 font-medium shrink-0">
                      <Pin className="w-3.5 h-3.5" />
                      سنجاق شده
                    </span>
                  </>
                )}
              </div>
              {showStatus && <StatusIndicator status={notice.status} />}
            </div>

            <h3 className="text-base sm:text-[17px] font-bold text-slate-900 leading-snug group-hover:text-indigo-700 transition-colors line-clamp-2">
              {notice.title}
            </h3>
          </div>
        </div>

        <p className="text-sm text-slate-600 leading-relaxed line-clamp-2">
          {notice.summary}
        </p>

        <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-500 pt-1">
          <span className="font-medium text-slate-700">{notice.authorName}</span>
          {notice.authorOrg && (
            <>
              <span aria-hidden="true">·</span>
              <span className="truncate max-w-[160px]">{notice.authorOrg}</span>
            </>
          )}
          <span aria-hidden="true">·</span>
          <span className="tabular-nums">{formatPersianDate(notice.createdAt)}</span>
          <span aria-hidden="true">·</span>
          <span className="font-mono-code tabular-nums">#{notice.id}</span>
          {notice.location && (
            <>
              <span aria-hidden="true">·</span>
              <span className="inline-flex items-center gap-1 truncate max-w-[180px]">
                <MapPin className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                {notice.location}
              </span>
            </>
          )}
        </div>
      </div>

      <div className="pt-3 border-t border-slate-100 flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onOpenNotice(notice);
          }}
          className="text-xs font-semibold text-indigo-600 hover:text-indigo-800 px-3 py-2 -mr-2 rounded-xl hover:bg-indigo-50/70 transition-colors min-h-[44px] inline-flex items-center whitespace-nowrap"
        >
          مشاهده کامل
        </button>

        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onOpenQrModal(notice);
            }}
            aria-label="کد کیوآر اطلاعیه"
            className="min-h-[44px] px-3 rounded-xl text-xs font-medium text-slate-700 hover:bg-slate-100 transition-colors inline-flex items-center gap-1.5 whitespace-nowrap"
          >
            <QrCode className="w-4 h-4 text-indigo-600" />
            <span>کد QR</span>
          </button>

          <button
            type="button"
            onClick={handleCopy}
            aria-label="کپی لینک اطلاعیه"
            className="min-h-[44px] min-w-[44px] rounded-xl text-slate-600 hover:bg-slate-100 transition-colors inline-flex items-center justify-center"
          >
            {copied ? (
              <Check className="w-4 h-4 text-emerald-600" />
            ) : (
              <Copy className="w-4 h-4" />
            )}
          </button>

          <button
            type="button"
            onClick={handleShare}
            aria-label="اشتراک‌گذاری اطلاعیه"
            className="min-h-[44px] min-w-[44px] rounded-xl text-slate-600 hover:bg-slate-100 transition-colors inline-flex items-center justify-center"
          >
            <Share2 className="w-4 h-4" />
          </button>
        </div>
      </div>
    </article>
  );
}
