import { useEffect, useRef, useState, type ChangeEvent, type DragEvent } from 'react';
import { ImagePlus, LoaderCircle, Link2, Trash2, Upload, X } from 'lucide-react';
import { uploadAdminImage } from '@/services/adminService';

interface ImageUploadFieldProps {
  value?: string;
  folder?: 'packages' | 'destinations';
  onChange: (value: string) => void;
}

const MAX_FILE_SIZE = 10 * 1024 * 1024;
const ACCEPTED_TYPES: Record<string, string> = {
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.png': 'image/png',
  '.webp': 'image/webp',
};

export default function ImageUploadField({
  value = '',
  folder = 'packages',
  onChange,
}: ImageUploadFieldProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [showUrlInput, setShowUrlInput] = useState(false);
  const [urlInput, setUrlInput] = useState(value);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => setUrlInput(value), [value]);

  const resetFileInput = () => {
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const uploadFile = async (file?: File) => {
    if (!file || uploading) return;
    setError(null);
    const extension = file.name.slice(file.name.lastIndexOf('.')).toLowerCase();
    if (!ACCEPTED_TYPES[extension] || file.type !== ACCEPTED_TYPES[extension]) {
      setError('Choose a JPG, PNG, or WebP image.');
      resetFileInput();
      return;
    }
    if (file.size === 0 || file.size > MAX_FILE_SIZE) {
      setError('Image files must be larger than 0 bytes and no more than 10 MB.');
      resetFileInput();
      return;
    }

    setUploading(true);
    try {
      onChange(await uploadAdminImage(file, folder));
    } catch {
      setError('The image could not be uploaded. Check your connection and try again.');
    } finally {
      setUploading(false);
      resetFileInput();
    }
  };

  const handleFileChange = (event: ChangeEvent<HTMLInputElement>) => {
    void uploadFile(event.target.files?.[0]);
  };

  const handleDrop = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    setDragging(false);
    if (uploading) return;
    void uploadFile(event.dataTransfer.files[0]);
  };

  const applyUrl = () => {
    const candidate = urlInput.trim();
    if (!candidate) {
      onChange('');
      setError(null);
      return;
    }

    try {
      const parsed = new URL(candidate);
      if (!['http:', 'https:'].includes(parsed.protocol)) throw new Error('Unsupported URL protocol.');
      onChange(candidate);
      setError(null);
      setShowUrlInput(false);
    } catch {
      setError('Enter a valid HTTP or HTTPS image URL.');
    }
  };

  return (
    <div>
      <div className="mb-1.5 flex items-center justify-between">
        <span className="text-xs font-bold text-slate-600">Cover image</span>
        <button
          type="button"
          onClick={() => {
            setShowUrlInput((visible) => !visible);
            setError(null);
          }}
          className="inline-flex items-center gap-1 text-[11px] font-bold text-teal transition hover:text-navy"
        >
          <Link2 size={12} /> {showUrlInput ? 'Upload a file' : 'Or paste image URL'}
        </button>
      </div>

      {value ? (
        <div className="group relative aspect-video overflow-hidden rounded-2xl bg-slate-100">
          <img
            src={value}
            alt="Tour package cover preview"
            className="h-full w-full object-cover"
            onError={() => setError('This image URL could not be previewed.')}
          />
          <div className="absolute inset-0 flex items-end justify-end gap-2 bg-gradient-to-t from-black/55 via-transparent to-transparent p-3 opacity-100 transition sm:opacity-0 sm:group-hover:opacity-100">
            <button
              type="button"
              onClick={() => !uploading && fileInputRef.current?.click()}
              disabled={uploading}
              className="inline-flex items-center gap-1.5 rounded-lg bg-white px-3 py-2 text-xs font-bold text-navy shadow-sm transition hover:bg-teal-50 disabled:opacity-60"
            >
              <ImagePlus size={14} /> Replace
            </button>
            <button
              type="button"
              onClick={() => {
                onChange('');
                setUrlInput('');
                setError(null);
              }}
              aria-label="Remove cover image"
              className="rounded-lg bg-white p-2 text-rose-600 shadow-sm transition hover:bg-rose-50"
            >
              <Trash2 size={14} />
            </button>
          </div>
          {uploading && (
            <div className="absolute inset-0 grid place-items-center bg-navy/35 text-white">
              <LoaderCircle size={28} className="animate-spin" />
            </div>
          )}
        </div>
      ) : showUrlInput ? (
        <div className="flex gap-2">
          <input
            type="url"
            value={urlInput}
            onChange={(event) => setUrlInput(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === 'Enter') {
                event.preventDefault();
                applyUrl();
              }
            }}
            placeholder="https://example.com/cover.jpg"
            aria-label="Image URL"
            className="min-w-0 flex-1 rounded-xl border border-slate-200 bg-slate-50/50 px-3.5 py-2.5 text-sm text-navy outline-none transition focus:border-teal focus:bg-white focus:ring-2 focus:ring-teal/15"
          />
          <button
            type="button"
            onClick={applyUrl}
            className="rounded-xl bg-navy px-3.5 text-xs font-bold text-white transition hover:bg-slate-800"
          >
            Use URL
          </button>
        </div>
      ) : (
        <div
          role="button"
          tabIndex={uploading ? -1 : 0}
          aria-label="Upload cover image"
          aria-disabled={uploading}
          onDragOver={(event) => {
            event.preventDefault();
            setDragging(true);
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={handleDrop}
          onKeyDown={(event) => {
            if (!uploading && (event.key === 'Enter' || event.key === ' ')) {
              event.preventDefault();
              fileInputRef.current?.click();
            }
          }}
          className={`relative grid aspect-video cursor-pointer place-items-center rounded-2xl border-2 border-dashed transition ${
            dragging ? 'border-teal bg-teal/5' : 'border-slate-200 bg-slate-50/60 hover:border-teal/60 hover:bg-teal/5'
          }`}
          onClick={() => fileInputRef.current?.click()}
        >
          {uploading ? (
            <div className="flex flex-col items-center gap-2 text-teal">
              <LoaderCircle size={28} className="animate-spin" />
              <span className="text-xs font-bold">Uploading image…</span>
            </div>
          ) : (
            <div className="flex flex-col items-center px-4 text-center">
              <span className="grid h-11 w-11 place-items-center rounded-2xl bg-white text-teal shadow-sm">
                <Upload size={19} />
              </span>
              <span className="mt-2 text-xs font-bold text-navy">Drop an image or browse</span>
              <span className="mt-1 text-[11px] text-slate-400">JPG, PNG, or WebP · up to 10 MB</span>
            </div>
          )}
        </div>
      )}

      <input
        ref={fileInputRef}
        type="file"
        accept=".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp"
        onChange={handleFileChange}
        className="hidden"
      />

      {showUrlInput && value && (
        <div className="mt-2 flex items-center gap-2">
          <input
            type="url"
            value={urlInput}
            onChange={(event) => setUrlInput(event.target.value)}
            placeholder="https://example.com/cover.jpg"
            aria-label="Replacement image URL"
            className="min-w-0 flex-1 rounded-xl border border-slate-200 bg-slate-50/50 px-3 py-2 text-xs text-navy outline-none focus:border-teal"
          />
          <button
            type="button"
            onClick={applyUrl}
            className="rounded-lg bg-navy px-3 py-2 text-[11px] font-bold text-white"
          >
            Use URL
          </button>
          <button
            type="button"
            aria-label="Close URL input"
            onClick={() => setShowUrlInput(false)}
            className="rounded-lg p-2 text-slate-400 hover:bg-slate-100"
          >
            <X size={14} />
          </button>
        </div>
      )}

      {error && (
        <p role="alert" className="mt-2 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700">
          {error}
        </p>
      )}
    </div>
  );
}
