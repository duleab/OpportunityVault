import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowRight, Sparkles } from 'lucide-react';
import { Button } from '../ui/Button';
import { Input } from '../ui/Input';
import { FileUpload } from '../ui/FileUpload';

export function QuickAnalyzerCard() {
  const navigate = useNavigate();
  const [url, setUrl] = useState('');
  const [pdfFile, setPdfFile] = useState<File | null>(null);
  const [error, setError] = useState<string | null>(null);

  const handleAnalyze = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = url.trim();

    if (!trimmed && !pdfFile) {
      setError('Enter an official opportunity URL or attach a PDF first.');
      return;
    }

    if (trimmed) {
      try {
        const parsed = new URL(trimmed);
        if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
          setError('URL must begin with https:// or http://.');
          return;
        }
      } catch {
        setError('Enter a valid URL (e.g. https://university.edu/scholarship).');
        return;
      }
    }

    setError(null);
    const params = trimmed ? `?url=${encodeURIComponent(trimmed)}` : '';
    navigate(`/analyze${params}`, {
      state: { prefillUrl: trimmed || undefined, prefillFile: pdfFile ?? undefined },
    });
  };

  return (
    <section aria-labelledby="quick-analyzer-heading" className="card p-5">
      <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between border-b border-[var(--ov-border)] pb-3 mb-4">
        <div>
          <h2 id="quick-analyzer-heading" className="text-base font-semibold text-[var(--ov-navy)]">
            Quick AI Analyzer
          </h2>
          <p className="text-xs text-[var(--ov-text-muted)]">
            Launch an official-source eligibility evaluation from a URL or call PDF.
          </p>
        </div>
        <Link
          to="/analyze"
          className="inline-flex items-center gap-1 text-xs font-medium text-[var(--ov-primary)]"
        >
          Open full AI Analyzer
          <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
        </Link>
      </div>

      <form onSubmit={handleAnalyze} className="grid gap-4 lg:grid-cols-12 items-start">
        <div className="lg:col-span-6">
          <Input
            label="Opportunity URL"
            type="url"
            value={url}
            onChange={(e) => {
              setUrl(e.target.value);
              if (error) setError(null);
            }}
            placeholder="https://example.edu/fellowship-call"
            error={error ?? undefined}
            helperText="Paste an official programme or funding page URL."
          />
        </div>

        <div className="lg:col-span-4">
          <FileUpload
            label="Upload PDF (optional)"
            accept=".pdf,application/pdf"
            helperText="PDF call document up to 10 MB"
            file={pdfFile}
            onFileSelect={(f) => {
              setPdfFile(f);
              if (error) setError(null);
            }}
          />
        </div>

        <div className="lg:col-span-2 lg:pt-6">
          <Button type="submit" className="w-full">
            <Sparkles className="h-4 w-4" aria-hidden="true" />
            Analyze
          </Button>
        </div>
      </form>
    </section>
  );
}
