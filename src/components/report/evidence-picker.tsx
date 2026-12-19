'use client';

import { useRef } from 'react';
import { Camera, Film, ImagePlus, X } from 'lucide-react';
import { toast } from 'sonner';
import { EVIDENCE_LIMITS } from '@/lib/constants';
import { validateFile, type PickedFile } from '@/lib/media';
import { cn } from '@/lib/utils';

export function EvidencePicker({
  files,
  onChange,
  max = EVIDENCE_LIMITS.maxFiles,
  disabled,
}: {
  files: PickedFile[];
  onChange: (files: PickedFile[]) => void;
  max?: number;
  disabled?: boolean;
}) {
  const inputRef = useRef<HTMLInputElement>(null);

  const add = (list: FileList | null) => {
    if (!list) return;
    const next = [...files];
    for (const file of Array.from(list)) {
      if (next.length >= max) {
        toast.error(`You can attach up to ${max} files.`);
        break;
      }
      const err = validateFile(file);
      if (err) {
        toast.error(err);
        continue;
      }
      next.push({
        id: crypto.randomUUID(),
        file,
        kind: file.type.startsWith('video/') ? 'video' : 'image',
        preview: URL.createObjectURL(file),
      });
    }
    onChange(next);
    if (inputRef.current) inputRef.current.value = '';
  };

  const remove = (id: string) => {
    const f = files.find((x) => x.id === id);
    if (f) URL.revokeObjectURL(f.preview);
    onChange(files.filter((x) => x.id !== id));
  };

  return (
    <div>
      <div className="grid grid-cols-3 gap-3 sm:grid-cols-5">
        {files.map((f) => (
          <div key={f.id} className="group relative aspect-square overflow-hidden rounded-xl border border-border bg-muted">
            {f.kind === 'image' ? (
              // eslint-disable-next-line @next/next/no-img-element -- local blob preview
              <img src={f.preview} alt={f.file.name} className="size-full object-cover" />
            ) : (
              <div className="flex size-full flex-col items-center justify-center gap-1 bg-navy-900 p-2 text-white">
                <Film className="size-6" />
                <span className="line-clamp-2 text-center text-[0.65rem]">{f.file.name}</span>
              </div>
            )}
            <button
              type="button"
              onClick={() => remove(f.id)}
              disabled={disabled}
              className="absolute right-1.5 top-1.5 flex size-6 items-center justify-center rounded-full bg-navy-950/70 text-white opacity-90 transition hover:bg-red-600"
              aria-label={`Remove ${f.file.name}`}
            >
              <X className="size-3.5" />
            </button>
          </div>
        ))}
        {files.length < max && (
          <button
            type="button"
            disabled={disabled}
            onClick={() => inputRef.current?.click()}
            className={cn(
              'flex aspect-square flex-col items-center justify-center gap-1.5 rounded-xl border-2 border-dashed border-input bg-white text-muted-foreground transition hover:border-brand-400 hover:bg-brand-50 hover:text-brand-700',
              files.length === 0 && 'col-span-3 aspect-auto py-8 sm:col-span-5',
            )}
          >
            {files.length === 0 ? (
              <>
                <span className="flex gap-2">
                  <Camera className="size-6" />
                  <Film className="size-6" />
                </span>
                <span className="text-sm font-semibold">Add photos or videos</span>
                <span className="text-xs">Up to {max} files · images 8 MB · videos 20 MB</span>
              </>
            ) : (
              <>
                <ImagePlus className="size-6" />
                <span className="text-xs font-semibold">Add more</span>
              </>
            )}
          </button>
        )}
      </div>
      <input
        ref={inputRef}
        type="file"
        multiple
        hidden
        accept={[...EVIDENCE_LIMITS.imageTypes, ...EVIDENCE_LIMITS.videoTypes].join(',')}
        onChange={(e) => add(e.target.files)}
      />
    </div>
  );
}
