'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Upload } from 'lucide-react';
import { toast } from 'sonner';
import { EvidencePicker } from '@/components/report/evidence-picker';
import { uploadEvidence } from '@/components/report/upload-evidence';
import { Button } from '@/components/ui/button';
import type { PickedFile } from '@/lib/media';

export function AddEvidence({ userId, complaintId, remaining }: { userId: string; complaintId: string; remaining: number }) {
  const router = useRouter();
  const [files, setFiles] = useState<PickedFile[]>([]);
  const [busy, setBusy] = useState(false);
  if (remaining <= 0) return null;

  const upload = async () => {
    setBusy(true);
    const res = await uploadEvidence(userId, complaintId, files);
    setBusy(false);
    files.forEach((f) => URL.revokeObjectURL(f.preview));
    setFiles([]);
    if (res.error) toast.error(res.error);
    else if (res.failed) toast.warning(`${res.uploaded} uploaded, ${res.failed} failed. Please try again.`);
    else toast.success('Evidence added. Management has been notified.');
    router.refresh();
  };

  return (
    <div className="space-y-3">
      <EvidencePicker files={files} onChange={setFiles} max={remaining} disabled={busy} />
      {files.length > 0 && (
        <Button onClick={upload} loading={busy} size="sm">
          {!busy && <Upload />} Upload {files.length} file{files.length > 1 ? 's' : ''}
        </Button>
      )}
    </div>
  );
}
