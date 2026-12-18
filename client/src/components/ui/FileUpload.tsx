import { ChangeEvent, DragEvent, useId, useRef, useState } from 'react';
import { FileText, Upload, X } from 'lucide-react';
import { Button } from './Button';

interface FileUploadProps {
  label: string;
  accept?: string;
  helperText?: string;
  file: File | null;
  onFileSelect: (file: File | null) => void;
  error?: string;
  maxSizeBytes?: number;
  disabled?: boolean;
}

export function FileUpload({
  label,
  accept = '.pdf,image/*',
  helperText = 'PDF or screenshot up to 10 MB',
  file,
  onFileSelect,
  error,
  maxSizeBytes = 10 * 1024 * 1024,
  disabled = false,
}: FileUploadProps) {
  const inputId = useId();
  const inputRef = useRef<HTMLInputElement>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);

  const displayedError = error ?? localError;

  const handleCandidate = (candidate: File | null) => {
    setLocalError(null);
    if (!candidate) {
      onFileSelect(null);
      return;
    }
    if (candidate.size > maxSizeBytes) {
      const maxMb = Math.round(maxSizeBytes / (1024 * 1024));
      setLocalError(`File exceeds ${maxMb} MB limit.`);
      return;
    }
    onFileSelect(candidate);
  };

  const handleChange = (e: ChangeEvent<HTMLInputElement>) => {
    const picked = e.target.files?.[0] ?? null;
    handleCandidate(picked);
  };

  const handleDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    if (disabled) return;
    const dropped = e.dataTransfer.files?.[0] ?? null;
    handleCandidate(dropped);
  };

  const clearFile = () => {
    setLocalError(null);
    if (inputRef.current) inputRef.current.value = '';
    onFileSelect(null);
  };

  return (
    <div className="space-y-1.5">
      <label htmlFor={inputId} className="block text-sm font-medium text-[var(--ov-navy)]">
        {label}
      </label>

      <div
        onDragOver={(e) => {
          e.preventDefault();
          if (!disabled) setIsDragging(true);
        }}
        onDragLeave={() => setIsDragging(false)}
        onDrop={handleDrop}
        className={`rounded-lg border border-dashed p-4 transition-colors ${
          isDragging
            ? 'border-[var(--ov-primary)] bg-[var(--ov-primary-soft)]'
            : displayedError
              ? 'border-[var(--ov-danger)] bg-[var(--ov-surface)]'
              : 'border-[var(--ov-border-strong)] bg-[var(--ov-bg)]'
        }`}
      >
        <input
          id={inputId}
          ref={inputRef}
          type="file"
          accept={accept}
          disabled={disabled}
          onChange={handleChange}
          className="sr-only"
        />

        {file ? (
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 min-w-0">
              <FileText className="h-4 w-4 shrink-0 text-[var(--ov-primary)]" aria-hidden="true" />
              <div className="min-w-0">
                <p className="text-sm font-medium text-[var(--ov-text)] truncate">{file.name}</p>
                <p className="text-xs text-[var(--ov-text-muted)] font-mono">
                  {(file.size / 1024).toFixed(1)} KB
                </p>
              </div>
            </div>
            <Button
              variant="ghost"
              size="sm"
              onClick={clearFile}
              aria-label={`Remove ${file.name}`}
              disabled={disabled}
            >
              <X className="h-4 w-4" aria-hidden="true" />
              Remove
            </Button>
          </div>
        ) : (
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <Upload className="h-4 w-4 shrink-0 text-[var(--ov-text-muted)]" aria-hidden="true" />
              <div>
                <p className="text-sm text-[var(--ov-text)]">Drag and drop a file here, or choose from device</p>
                <p className="text-xs text-[var(--ov-text-muted)]">{helperText}</p>
              </div>
            </div>
            <Button
              variant="secondary"
              size="sm"
              disabled={disabled}
              onClick={() => inputRef.current?.click()}
            >
              Choose file
            </Button>
          </div>
        )}
      </div>

      {displayedError && (
        <p role="alert" className="text-xs text-[var(--ov-danger)]">
          {displayedError}
        </p>
      )}
    </div>
  );
}
