import type { UploadedSignedDocument } from '../types/mednote';

export const MAX_PDF_UPLOAD_BYTES = 5 * 1024 * 1024; // 5 MB (stored in chunked Firestore docs when > ~630 KB)
export const MAX_SINGLE_DOC_DATA_URL_CHARS = 840000; // Single-doc fast path (safely under Firestore 1 MiB limit)
export const CHUNK_DATA_URL_CHARS = 750000; // Per-chunk max chars (safely under Firestore 1 MiB limit)
export const MAX_CHUNK_COUNT = 12; // Up to ~9M chars (~6.7 MB binary)
export const MAX_DATA_URL_CHARS = 7500000; // Hard cap for encoded PDF/image data URL (~5.6 MB binary)
export const MAX_IMAGE_TARGET_CHARS = 1800000; // Keep uploaded lab/cert photos sharp while fast to sync
export const MAX_SIGNATURE_DATA_URL_CHARS = 180000;

export function splitDataUrlIntoChunks(dataUrl: string): string[] {
  const chunks: string[] = [];
  for (let i = 0; i < dataUrl.length; i += CHUNK_DATA_URL_CHARS) {
    chunks.push(dataUrl.slice(i, i + CHUNK_DATA_URL_CHARS));
  }
  return chunks;
}

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        resolve(reader.result);
      } else {
        reject(new Error('Could not read file contents.'));
      }
    };
    reader.onerror = () => reject(new Error('Failed to read selected file.'));
    reader.readAsDataURL(file);
  });
}

function compressImageDataUrl(
  dataUrl: string,
  maxWidth: number,
  maxChars: number,
  preferPng = false
): Promise<string> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      let width = img.width;
      let height = img.height;
      if (width > maxWidth) {
        height = Math.round((height * maxWidth) / width);
        width = maxWidth;
      }

      const canvas = document.createElement('canvas');
      canvas.width = Math.max(1, width);
      canvas.height = Math.max(1, height);
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        reject(new Error('Canvas context unavailable.'));
        return;
      }

      if (!preferPng) {
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
      }
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);

      if (preferPng) {
        const pngUrl = canvas.toDataURL('image/png');
        if (pngUrl.length <= maxChars) {
          resolve(pngUrl);
          return;
        }
      }

      let quality = 0.88;
      let output = canvas.toDataURL('image/jpeg', quality);
      while (output.length > maxChars && quality > 0.45) {
        quality -= 0.1;
        output = canvas.toDataURL('image/jpeg', quality);
      }

      if (output.length > maxChars) {
        const scale = Math.sqrt(maxChars / output.length) * 0.85;
        canvas.width = Math.max(200, Math.round(canvas.width * scale));
        canvas.height = Math.max(200, Math.round(canvas.height * scale));
        const ctx2 = canvas.getContext('2d');
        if (ctx2) {
          ctx2.fillStyle = '#ffffff';
          ctx2.fillRect(0, 0, canvas.width, canvas.height);
          ctx2.drawImage(img, 0, 0, canvas.width, canvas.height);
          output = canvas.toDataURL('image/jpeg', 0.78);
        }
      }

      resolve(output);
    };
    img.onerror = () => reject(new Error('Invalid image file.'));
    img.src = dataUrl;
  });
}

export async function prepareSignedCertificateFile(
  file: File
): Promise<UploadedSignedDocument> {
  const isPdf = file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf');
  const isImage = file.type.startsWith('image/');

  if (!isPdf && !isImage) {
    throw new Error('Please upload a PDF, PNG, JPG, or WEBP file.');
  }

  if (isPdf) {
    if (file.size > MAX_PDF_UPLOAD_BYTES) {
      throw new Error(
        'PDF exceeds the 5 MB upload limit. Please compress the PDF or upload clear JPG/PNG photos instead.'
      );
    }
    const dataUrl = await readFileAsDataUrl(file);
    if (dataUrl.length > MAX_DATA_URL_CHARS) {
      throw new Error('Encoded PDF exceeds the 5 MB upload limit. Please use a smaller file.');
    }
    return {
      fileName: file.name,
      mimeType: 'application/pdf',
      dataUrl,
      uploadedAt: new Date().toISOString(),
    };
  }

  const rawDataUrl = await readFileAsDataUrl(file);
  const finalDataUrl =
    rawDataUrl.length <= MAX_IMAGE_TARGET_CHARS
      ? rawDataUrl
      : await compressImageDataUrl(rawDataUrl, 1800, MAX_IMAGE_TARGET_CHARS, false);

  if (finalDataUrl.length > MAX_DATA_URL_CHARS) {
    throw new Error('Image could not be compressed below 5 MB. Please upload a smaller image.');
  }

  const mimeMatch = finalDataUrl.match(/^data:([^;]+);/);
  return {
    fileName: file.name,
    mimeType: mimeMatch?.[1] || file.type || 'image/jpeg',
    dataUrl: finalDataUrl,
    uploadedAt: new Date().toISOString(),
  };
}

export async function prepareSignatureImageDataUrl(file: File): Promise<string> {
  const rawDataUrl = await readFileAsDataUrl(file);
  if (rawDataUrl.length <= MAX_SIGNATURE_DATA_URL_CHARS) {
    return rawDataUrl;
  }
  return compressImageDataUrl(rawDataUrl, 600, MAX_SIGNATURE_DATA_URL_CHARS, false);
}
