'use client';

import { attachEvidence } from '@/actions/complaints';
import { compressImage, extensionFor, type PickedFile } from '@/lib/media';
import { createClient } from '@/lib/supabase/client';

/** Uploads straight to Supabase Storage (never through the web server), then records the files. */
export async function uploadEvidence(userId: string, complaintId: string, files: PickedFile[], onProgress?: (done: number) => void) {
  const supabase = createClient();
  const uploaded: { path: string; name: string; mimeType: string; size: number }[] = [];
  let failed = 0;

  for (const f of files) {
    try {
      const body = f.kind === 'image' ? await compressImage(f.file) : f.file;
      const mimeType = f.kind === 'image' && body !== f.file ? 'image/jpeg' : f.file.type;
      const path = `${userId}/${complaintId}/${crypto.randomUUID()}.${extensionFor(mimeType)}`;
      const { error } = await supabase.storage.from('evidence').upload(path, body, { contentType: mimeType, upsert: false });
      if (error) throw error;
      uploaded.push({ path, name: f.file.name.slice(0, 200), mimeType, size: body.size });
    } catch (e) {
      console.error('upload failed', e);
      failed++;
    }
    onProgress?.(uploaded.length + failed);
  }

  if (uploaded.length) {
    const res = await attachEvidence({ complaintId, files: uploaded });
    if (!res.ok) return { uploaded: 0, failed: files.length, error: res.error };
  }
  return { uploaded: uploaded.length, failed, error: null as string | null };
}
