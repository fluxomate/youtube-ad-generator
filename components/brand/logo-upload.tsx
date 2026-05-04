'use client';

import { useRef, useState } from 'react';
import { Upload, X } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { uploadClientAsset } from '@/lib/client-upload';
import { SignedImage } from './signed-image';

interface Props {
  clientId: string;
  logoPath: string | null;
  onChange: (path: string | null) => void;
}

export function LogoUpload({ clientId, logoPath, onChange }: Props) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);

  async function onFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    try {
      const { path } = await uploadClientAsset({ clientId, kind: 'logo', file });
      onChange(path);
      toast.success('Logo uploaded');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Upload failed');
    } finally {
      setUploading(false);
      if (inputRef.current) inputRef.current.value = '';
    }
  }

  return (
    <div className="flex items-center gap-3">
      <div className="h-16 w-16 rounded-lg bg-surface-2 border border-border overflow-hidden flex items-center justify-center">
        {logoPath ? (
          <SignedImage
            bucket="logos"
            path={logoPath}
            alt="Logo"
            className="h-full w-full object-contain"
            cacheKey={logoPath}
          />
        ) : (
          <span className="text-[10px] text-txt-tertiary">No logo</span>
        )}
      </div>
      <div className="flex flex-col gap-1.5">
        <input
          ref={inputRef}
          type="file"
          accept="image/*"
          className="hidden"
          onChange={onFile}
        />
        <Button
          type="button"
          size="sm"
          variant="secondary"
          onClick={() => inputRef.current?.click()}
          loading={uploading}
          leftIcon={<Upload className="h-3 w-3" />}
        >
          {logoPath ? 'Replace' : 'Upload logo'}
        </Button>
        {logoPath && (
          <Button
            type="button"
            size="sm"
            variant="ghost"
            onClick={() => onChange(null)}
            leftIcon={<X className="h-3 w-3" />}
          >
            Remove
          </Button>
        )}
      </div>
    </div>
  );
}
