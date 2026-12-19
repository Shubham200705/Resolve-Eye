'use client';

import { EVIDENCE_LIMITS } from '@/lib/constants';

export interface PickedFile {
  id: string;
  file: File;
  kind: 'image' | 'video';
  preview: string;
}

export function validateFile(file: File): string | null {
  const isImage = (EVIDENCE_LIMITS.imageTypes as readonly string[]).includes(file.type);
  const isVideo = (EVIDENCE_LIMITS.videoTypes as readonly string[]).includes(file.type);
  if (!isImage && !isVideo) return `${file.name}: only JPG, PNG, WEBP images or MP4, WEBM, MOV videos are allowed.`;
  if (isImage && file.size > EVIDENCE_LIMITS.maxImageBytes) return `${file.name}: images must be under 8 MB.`;
  if (isVideo && file.size > EVIDENCE_LIMITS.maxVideoBytes) return `${file.name}: videos must be under 20 MB.`;
  return null;
}

async function loadImage(file: Blob): Promise<HTMLImageElement> {
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    return img;
  } finally {
    URL.revokeObjectURL(url);
  }
}

/** Downscale + re-encode as JPEG. Keeps storage use low on the free plan and strips EXIF/location data. */
export async function compressImage(file: File, maxSide = 1600, quality = 0.82): Promise<Blob> {
  const img = await loadImage(file);
  const scale = Math.min(1, maxSide / Math.max(img.naturalWidth, img.naturalHeight));
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(img.naturalWidth * scale);
  canvas.height = Math.round(img.naturalHeight * scale);
  const ctx = canvas.getContext('2d');
  if (!ctx) return file;
  ctx.fillStyle = '#fff';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
  const blob = await new Promise<Blob | null>((res) => canvas.toBlob(res, 'image/jpeg', quality));
  return blob && blob.size < file.size ? blob : file;
}

/** Small base64 JPEG for AI analysis (keeps requests well under hosting body limits). */
export async function toAiImage(file: File): Promise<{ mimeType: 'image/jpeg'; data: string }> {
  const blob = await compressImage(file, 768, 0.7);
  const buf = new Uint8Array(await blob.arrayBuffer());
  let bin = '';
  for (let i = 0; i < buf.length; i += 0x8000) bin += String.fromCharCode(...buf.subarray(i, i + 0x8000));
  return { mimeType: 'image/jpeg', data: btoa(bin) };
}

export function extensionFor(mime: string) {
  return (
    { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp', 'video/mp4': 'mp4', 'video/webm': 'webm', 'video/quicktime': 'mov' }[mime] ?? 'bin'
  );
}
