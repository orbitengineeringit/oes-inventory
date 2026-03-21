import * as React from 'react';
import { useState, useRef, useCallback } from 'react';
import { Button } from '@/components/ui/button';
import { ImagePlus, X, Loader2 } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';
import { cn } from '@/lib/utils';

interface ImageUploadProps {
  value?: string | null;
  onChange: (url: string | null) => void;
  bucket?: string;
  folder?: string;
  maxSizeKB?: number;
  className?: string;
}

// Compress image to target size using canvas
const compressImage = (file: File, maxSizeKB: number = 100, maxDimension: number = 400): Promise<Blob> => {
  return new Promise((resolve, reject) => {
    const img = new Image();
    const reader = new FileReader();

    reader.onload = (e) => {
      img.onload = () => {
        const canvas = document.createElement('canvas');
        let { width, height } = img;

        // Scale down if larger than max dimension
        if (width > maxDimension || height > maxDimension) {
          const ratio = Math.min(maxDimension / width, maxDimension / height);
          width = Math.round(width * ratio);
          height = Math.round(height * ratio);
        }

        canvas.width = width;
        canvas.height = height;

        const ctx = canvas.getContext('2d');
        if (!ctx) return reject(new Error('Canvas not supported'));

        ctx.drawImage(img, 0, 0, width, height);

        // Start with high quality, reduce until under maxSizeKB
        let quality = 0.8;
        const tryCompress = () => {
          canvas.toBlob(
            (blob) => {
              if (!blob) return reject(new Error('Compression failed'));
              if (blob.size / 1024 <= maxSizeKB || quality <= 0.1) {
                resolve(blob);
              } else {
                quality -= 0.1;
                tryCompress();
              }
            },
            'image/webp',
            quality
          );
        };
        tryCompress();
      };
      img.onerror = () => reject(new Error('Invalid image'));
      img.src = e.target?.result as string;
    };
    reader.onerror = () => reject(new Error('Failed to read file'));
    reader.readAsDataURL(file);
  });
};

export const ImageUpload = ({
  value,
  onChange,
  bucket = 'material-images',
  folder = 'materials',
  maxSizeKB = 100,
  className,
}: ImageUploadProps) => {
  const [uploading, setUploading] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  const handleUpload = useCallback(async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      toast.error('Please select an image file');
      return;
    }

    setUploading(true);
    try {
      // Compress image
      const compressed = await compressImage(file, maxSizeKB);
      const fileName = `${folder}/${Date.now()}-${Math.random().toString(36).slice(2)}.webp`;

      const { error: uploadError } = await supabase.storage
        .from(bucket)
        .upload(fileName, compressed, {
          contentType: 'image/webp',
          upsert: false,
        });

      if (uploadError) throw uploadError;

      // Store the file path for signed URL generation
      const { data: signedUrlData } = await supabase.storage
        .from(bucket)
        .createSignedUrl(fileName, 31536000); // 1 year expiry

      onChange(signedUrlData?.signedUrl || fileName);
      toast.success(`Image uploaded (${Math.round(compressed.size / 1024)}KB)`);
    } catch (err: any) {
      toast.error(err.message || 'Upload failed');
    } finally {
      setUploading(false);
      if (inputRef.current) inputRef.current.value = '';
    }
  }, [bucket, folder, maxSizeKB, onChange]);

  const handleRemove = useCallback(async () => {
    if (!value) return;
    // Extract path from URL
    try {
      const url = new URL(value);
      const pathParts = url.pathname.split(`/object/public/${bucket}/`);
      if (pathParts[1]) {
        await supabase.storage.from(bucket).remove([pathParts[1]]);
      }
    } catch {
      // Ignore removal errors
    }
    onChange(null);
  }, [value, bucket, onChange]);

  return (
    <div className={cn('space-y-2', className)}>
      <input
        ref={inputRef}
        type="file"
        accept="image/*"
        onChange={handleUpload}
        className="hidden"
      />

      {value ? (
        <div className="relative w-20 h-20 rounded-lg overflow-hidden border border-border group">
          <img
            src={value}
            alt="Material"
            className="w-full h-full object-cover"
            loading="lazy"
          />
          <button
            type="button"
            onClick={handleRemove}
            className="absolute top-0.5 right-0.5 bg-destructive text-destructive-foreground rounded-full p-0.5 opacity-0 group-hover:opacity-100 transition-opacity"
          >
            <X className="h-3 w-3" />
          </button>
        </div>
      ) : (
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => inputRef.current?.click()}
          disabled={uploading}
          className="h-20 w-20 flex flex-col items-center justify-center gap-1 border-dashed"
        >
          {uploading ? (
            <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
          ) : (
            <>
              <ImagePlus className="h-5 w-5 text-muted-foreground" />
              <span className="text-[9px] text-muted-foreground">Add Photo</span>
            </>
          )}
        </Button>
      )}
    </div>
  );
};
