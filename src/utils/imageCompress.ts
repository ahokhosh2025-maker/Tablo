import { FIELD_LIMITS } from '../types';

export async function compressNoticeImage(file: File): Promise<string> {
  if (!file.type.startsWith('image/')) {
    throw new Error('لطفاً یک فایل تصویر معتبر (PNG، JPG یا WebP) انتخاب کنید.');
  }

  const bitmapUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('امکان خواندن تصویر انتخاب‌شده وجود ندارد.'));
      el.src = bitmapUrl;
    });

    const maxDim = 1280;
    let width = img.naturalWidth || img.width;
    let height = img.naturalHeight || img.height;

    if (width > maxDim || height > maxDim) {
      if (width >= height) {
        height = Math.round((height * maxDim) / width);
        width = maxDim;
      } else {
        width = Math.round((width * maxDim) / height);
        height = maxDim;
      }
    }

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('مرورگر امکان پردازش تصویر را ندارد.');
    }

    // Fill white background for transparent PNGs converted to JPEG
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, width, height);
    ctx.drawImage(img, 0, 0, width, height);

    let quality = 0.84;
    let dataUrl = canvas.toDataURL('image/jpeg', quality);

    while (dataUrl.length > 480000 && quality > 0.35) {
      quality -= 0.12;
      dataUrl = canvas.toDataURL('image/jpeg', quality);
    }

    // If still oversized, scale down dimensions further
    if (dataUrl.length > FIELD_LIMITS.imageDataMax - 10000) {
      const scale = 0.7;
      canvas.width = Math.round(width * scale);
      canvas.height = Math.round(height * scale);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      dataUrl = canvas.toDataURL('image/jpeg', 0.72);
    }

    if (dataUrl.length > FIELD_LIMITS.imageDataMax) {
      throw new Error('حجم تصویر بسیار زیاد است. لطفاً تصویر سبک‌تری انتخاب کنید.');
    }

    return dataUrl;
  } finally {
    URL.revokeObjectURL(bitmapUrl);
  }
}
