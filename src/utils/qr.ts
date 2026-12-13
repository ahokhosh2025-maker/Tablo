import QRCode from 'qrcode';
import { CATEGORY_META, type Notice } from '../types';

export function getNoticeShareUrl(noticeId: string): string {
  if (typeof window === 'undefined') return '';
  const url = new URL(window.location.origin);
  url.searchParams.set('notice', noticeId);
  return url.toString();
}

export async function generateQrDataUrl(text: string, width = 360): Promise<string> {
  return QRCode.toDataURL(text, {
    width,
    margin: 2,
    errorCorrectionLevel: 'M',
    color: {
      dark: '#0f172a',
      light: '#ffffff',
    },
  });
}

function wrapRtlLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxLines: number
): string[] {
  const words = text.trim().split(/\s+/);
  const lines: string[] = [];
  let current = '';

  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    if (ctx.measureText(candidate).width <= maxWidth) {
      current = candidate;
    } else {
      if (current) lines.push(current);
      current = word;
      if (lines.length === maxLines - 1) break;
    }
  }
  if (current && lines.length < maxLines) {
    lines.push(current);
  }
  if (lines.length === maxLines && words.join(' ').length > lines.join(' ').length) {
    lines[maxLines - 1] = `${lines[maxLines - 1].slice(0, -1)}…`;
  }
  return lines;
}

export async function downloadNoticeQrPoster(notice: Notice): Promise<void> {
  const shareUrl = getNoticeShareUrl(notice.id);
  const qrDataUrl = await generateQrDataUrl(shareUrl, 520);

  const canvas = document.createElement('canvas');
  canvas.width = 900;
  canvas.height = 1140;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  // Background
  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  // Outer crisp card
  const cardX = 56;
  const cardY = 56;
  const cardW = canvas.width - 112;
  const cardH = canvas.height - 112;
  const radius = 36;

  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.roundRect(cardX, cardY, cardW, cardH, radius);
  ctx.fill();

  ctx.strokeStyle = '#e2e8f0';
  ctx.lineWidth = 2;
  ctx.stroke();

  // Top header band inside card
  ctx.fillStyle = '#4f46e5';
  ctx.beginPath();
  ctx.roundRect(cardX, cardY, cardW, 112, [radius, radius, 0, 0]);
  ctx.fill();

  // Brand + Category
  ctx.direction = 'rtl';
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffffff';
  ctx.font = '700 32px Vazirmatn, sans-serif';
  const catLabel = CATEGORY_META[notice.category]?.label ?? 'اطلاعیه آنلاین';
  ctx.fillText(`تابلو  ·  ${catLabel}`, canvas.width / 2, cardY + 68);

  // Notice Title
  ctx.fillStyle = '#0f172a';
  ctx.font = '700 34px Vazirmatn, sans-serif';
  const titleLines = wrapRtlLines(ctx, notice.title, cardW - 110, 2);
  let y = cardY + 184;
  for (const line of titleLines) {
    ctx.fillText(line, canvas.width / 2, y);
    y += 50;
  }

  // Author / Org line
  ctx.fillStyle = '#64748b';
  ctx.font = '500 22px Vazirmatn, sans-serif';
  const authorLine = notice.authorOrg
    ? `${notice.authorName} · ${notice.authorOrg}`
    : notice.authorName;
  ctx.fillText(authorLine, canvas.width / 2, y + 12);

  // QR Frame
  const qrSize = 460;
  const qrBoxSize = 510;
  const qrBoxX = (canvas.width - qrBoxSize) / 2;
  const qrBoxY = cardY + 335;

  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.roundRect(qrBoxX, qrBoxY, qrBoxSize, qrBoxSize, 28);
  ctx.fill();
  ctx.strokeStyle = '#cbd5e1';
  ctx.lineWidth = 2;
  ctx.stroke();

  const img = new Image();
  img.crossOrigin = 'anonymous';
  await new Promise<void>((resolve, reject) => {
    img.onload = () => resolve();
    img.onerror = () => reject(new Error('QR image load failed'));
    img.src = qrDataUrl;
  });

  ctx.drawImage(
    img,
    (canvas.width - qrSize) / 2,
    qrBoxY + (qrBoxSize - qrSize) / 2,
    qrSize,
    qrSize
  );

  // Scan instruction
  ctx.fillStyle = '#1e293b';
  ctx.font = '600 26px Vazirmatn, sans-serif';
  ctx.fillText('برای مشاهده متن کامل اطلاعیه، کد را اسکن کنید', canvas.width / 2, qrBoxY + qrBoxSize + 64);

  // Code ID footer
  ctx.direction = 'ltr';
  ctx.fillStyle = '#64748b';
  ctx.font = '500 18px "JetBrains Mono", monospace';
  const shortUrl = shareUrl.replace(/^https?:\/\//, '');
  ctx.fillText(shortUrl.length > 54 ? `${shortUrl.slice(0, 51)}...` : shortUrl, canvas.width / 2, qrBoxY + qrBoxSize + 110);

  const link = document.createElement('a');
  link.download = `notice-qr-${notice.id}.png`;
  link.href = canvas.toDataURL('image/png');
  link.click();
}

export async function downloadRawQrPng(notice: Notice): Promise<void> {
  const shareUrl = getNoticeShareUrl(notice.id);
  const qrDataUrl = await generateQrDataUrl(shareUrl, 640);
  const link = document.createElement('a');
  link.download = `qr-${notice.id}.png`;
  link.href = qrDataUrl;
  link.click();
}
