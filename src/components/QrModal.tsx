import { X } from 'lucide-react';
import type { Notice } from '../types';
import { QrCodePanel } from './QrCodePanel';

interface QrModalProps {
  notice: Notice | null;
  onClose: () => void;
}

export function QrModal({ notice, onClose }: QrModalProps) {
  if (!notice) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/50 backdrop-blur-sm p-0 sm:p-4"
      onClick={onClose}
    >
      <div
        className="w-full sm:max-w-md bg-slate-50 rounded-t-3xl sm:rounded-2xl p-4 sm:p-5 space-y-3 max-h-[92vh] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="w-10 h-1.5 bg-slate-300 rounded-full mx-auto sm:hidden" />

        <div className="flex items-center justify-between px-1">
          <p className="text-sm font-bold text-slate-900 truncate pl-2">
            {notice.title}
          </p>
          <button
            type="button"
            onClick={onClose}
            aria-label="بستن"
            className="min-h-[44px] min-w-[44px] rounded-xl text-slate-500 hover:bg-slate-200/70 flex items-center justify-center shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <QrCodePanel notice={notice} />
      </div>
    </div>
  );
}
