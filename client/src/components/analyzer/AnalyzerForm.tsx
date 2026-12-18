import { Sparkles, XCircle, RotateCcw } from 'lucide-react';
import type {
  AnalysisDepthOption,
  AnalyzerProviderOption,
} from '../../types/analyzer.types';
import { Button } from '../ui/Button';
import { Input, Textarea } from '../ui/Input';
import { Select } from '../ui/Select';
import { FileUpload } from '../ui/FileUpload';

interface AnalyzerFormProps {
  url: string;
  onUrlChange: (v: string) => void;
  announcementText: string;
  onAnnouncementTextChange: (v: string) => void;
  file: File | null;
  onFileChange: (f: File | null) => void;
  provider: AnalyzerProviderOption;
  onProviderChange: (p: AnalyzerProviderOption) => void;
  depth: AnalysisDepthOption;
  onDepthChange: (d: AnalysisDepthOption) => void;
  validationError: string | null;
  loading: boolean;
  canRetry: boolean;
  onSubmit: (e: React.FormEvent) => void;
  onCancel: () => void;
  onRetry: () => void;
}

export function AnalyzerForm({
  url,
  onUrlChange,
  announcementText,
  onAnnouncementTextChange,
  file,
  onFileChange,
  provider,
  onProviderChange,
  depth,
  onDepthChange,
  validationError,
  loading,
  canRetry,
  onSubmit,
  onCancel,
  onRetry,
}: AnalyzerFormProps) {
  return (
    <form onSubmit={onSubmit} className="card p-5 space-y-5" noValidate>
      <div className="border-b border-[var(--ov-border)] pb-3">
        <h2 className="text-base font-semibold text-[var(--ov-navy)]">Opportunity Input</h2>
        <p className="text-xs text-[var(--ov-text-muted)]">
          Supply an official opportunity URL, upload a call PDF/screenshot, or paste announcement text.
        </p>
      </div>

      <Input
        label="Opportunity URL"
        type="url"
        value={url}
        onChange={(e) => onUrlChange(e.target.value)}
        placeholder="https://university.edu/fellowship-call"
        helperText="Used to verify the current official call page and published deadline."
        disabled={loading}
      />

      <FileUpload
        label="Upload PDF or Image"
        accept=".pdf,image/*"
        helperText="Attach an official call PDF or announcement screenshot (max 10 MB)."
        file={file}
        onFileSelect={onFileChange}
        disabled={loading}
      />

      <Textarea
        label="Announcement Text"
        value={announcementText}
        onChange={(e) => onAnnouncementTextChange(e.target.value)}
        placeholder="Paste the full scholarship, fellowship, PhD, or grant announcement text…"
        helperText="Optional if a URL or PDF is supplied."
        disabled={loading}
      />

      <div className="grid gap-4 sm:grid-cols-2">
        <Select
          label="AI Provider"
          value={provider}
          onChange={(e) => onProviderChange(e.target.value as AnalyzerProviderOption)}
          disabled={loading}
        >
          <option value="Automatic">Automatic</option>
          <option value="OpenAI">OpenAI</option>
          <option value="Gemini">Gemini</option>
        </Select>

        <Select
          label="Analysis Depth"
          value={depth}
          onChange={(e) => onDepthChange(e.target.value as AnalysisDepthOption)}
          disabled={loading}
        >
          <option value="Standard">Standard</option>
          <option value="Detailed">Detailed</option>
        </Select>
      </div>

      {validationError && (
        <div
          role="alert"
          className="rounded-md border border-[var(--ov-danger)]/40 bg-[#FEF2F2] px-3.5 py-2.5 text-xs text-[var(--ov-danger)]"
        >
          {validationError}
        </div>
      )}

      <div className="flex flex-wrap items-center gap-3 pt-1">
        <Button type="submit" disabled={loading}>
          <Sparkles className="h-4 w-4" aria-hidden="true" />
          {loading ? 'Analyzing…' : 'Analyze Opportunity'}
        </Button>

        {loading && (
          <Button variant="secondary" onClick={onCancel}>
            <XCircle className="h-4 w-4" aria-hidden="true" />
            Cancel
          </Button>
        )}

        {!loading && canRetry && (
          <Button variant="secondary" onClick={onRetry}>
            <RotateCcw className="h-4 w-4" aria-hidden="true" />
            Retry
          </Button>
        )}
      </div>
    </form>
  );
}
