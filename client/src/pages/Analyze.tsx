import { useEffect, useRef, useState } from 'react';
import { Link, useLocation, useSearchParams } from 'react-router-dom';
import toast from 'react-hot-toast';
import { useAuthStore } from '../store/authStore';
import type {
  AnalysisDepthOption,
  AnalysisStageState,
  AnalyzerProviderOption,
  AnalyzerResultData,
  EligibilityVerdict,
} from '../types/analyzer.types';
import {
  AnalyzerServiceError,
  createInitialAnalysisStages,
  getDemoAnalyzerSample,
  submitAnalysisRun,
  validateAnalyzerInput,
} from '../services/analyzerService';
import { AnalyzerForm } from '../components/analyzer/AnalyzerForm';
import { AnalyzerProgress } from '../components/analyzer/AnalyzerProgress';
import { AnalyzerResult } from '../components/analyzer/AnalyzerResult';
import { ErrorState } from '../components/ui/StateFeedback';

const DEMO_VERDICTS: EligibilityVerdict[] = [
  'Eligible',
  'Conditionally Eligible',
  'Not Eligible',
  'Expired',
  'Unverified',
];

interface LocationPrefillState {
  prefillUrl?: string;
  prefillFile?: File;
}

export function Analyze() {
  const accessToken = useAuthStore((s) => s.accessToken);
  const [searchParams] = useSearchParams();
  const location = useLocation();
  const prefillState = (location.state as LocationPrefillState | null) ?? null;

  const [url, setUrl] = useState(
    () => prefillState?.prefillUrl ?? searchParams.get('url') ?? ''
  );
  const [announcementText, setAnnouncementText] = useState('');
  const [file, setFile] = useState<File | null>(() => prefillState?.prefillFile ?? null);
  const [provider, setProvider] = useState<AnalyzerProviderOption>('Automatic');
  const [depth, setDepth] = useState<AnalysisDepthOption>('Standard');

  const [validationError, setValidationError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [stages, setStages] = useState<AnalysisStageState[]>(() => createInitialAnalysisStages(false));
  const [result, setResult] = useState<AnalyzerResultData | null>(null);

  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    return () => {
      abortRef.current?.abort();
    };
  }, []);

  const runAnalysis = async () => {
    const err = validateAnalyzerInput({ url, announcementText, file });
    if (err) {
      setValidationError(err);
      return;
    }

    setValidationError(null);
    setErrorMessage(null);
    setResult(null);
    setStages(createInitialAnalysisStages(true));
    setLoading(true);

    const controller = new AbortController();
    abortRef.current = controller;

    try {
      const response = await submitAnalysisRun(
        accessToken,
        {
          url: url.trim(),
          announcementText: announcementText.trim(),
          attachmentName: file?.name,
          attachmentMimeType: file?.type,
          attachmentSizeBytes: file?.size,
          provider,
          depth,
        },
        controller.signal
      );

      setStages(response.stages);
      if (response.result) {
        setResult(response.result);
      }
      if (response.status === 'failed' && response.errorMessage) {
        setErrorMessage(response.errorMessage);
      }
    } catch (caught) {
      const serviceErr =
        caught instanceof AnalyzerServiceError
          ? caught
          : new AnalyzerServiceError('HTTP_ERROR', 'Unexpected analysis error.');

      setStages((prev) =>
        prev.map((s) =>
          s.status === 'in_progress'
            ? {
                ...s,
                status: serviceErr.code === 'ABORTED' ? 'pending' : 'failed',
                confirmedByBackend: false,
                detail: serviceErr.message,
              }
            : s
        )
      );
      setErrorMessage(serviceErr.message);
    } finally {
      setLoading(false);
      abortRef.current = null;
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    void runAnalysis();
  };

  const handleCancel = () => {
    abortRef.current?.abort();
    setLoading(false);
  };

  const handleDemoInspect = (verdict: EligibilityVerdict) => {
    setErrorMessage(null);
    setValidationError(null);
    setStages(createInitialAnalysisStages(false));
    setResult(getDemoAnalyzerSample(verdict));
  };

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Header */}
      <header className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between border-b border-[var(--ov-border)] pb-4">
        <div>
          <h1>AI Analyzer</h1>
          <p className="mt-0.5 text-sm text-[var(--ov-text-muted)]">
            Verify official calls, match criteria against your Academic Profile, and review eligibility verdicts.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 text-xs">
          <Link to="/add" className="font-medium text-[var(--ov-primary)]">
            Classic Text Extractor
          </Link>
          <span className="text-[var(--ov-border-strong)]">|</span>
          <Link to="/add/manual" className="font-medium text-[var(--ov-primary)]">
            Manual Entry
          </Link>
        </div>
      </header>

      <div className="grid gap-6 lg:grid-cols-12 items-start">
        <div className="lg:col-span-6 space-y-6">
          <AnalyzerForm
            url={url}
            onUrlChange={setUrl}
            announcementText={announcementText}
            onAnnouncementTextChange={setAnnouncementText}
            file={file}
            onFileChange={setFile}
            provider={provider}
            onProviderChange={setProvider}
            depth={depth}
            onDepthChange={setDepth}
            validationError={validationError}
            loading={loading}
            canRetry={Boolean(errorMessage)}
            onSubmit={handleSubmit}
            onCancel={handleCancel}
            onRetry={() => void runAnalysis()}
          />
        </div>

        <div className="lg:col-span-6 space-y-6">
          <AnalyzerProgress stages={stages} running={loading} />

          {/* Explicit DEMO sample inspector for reviewing all 5 verdict states safely */}
          <section className="card p-5 space-y-3" aria-labelledby="demo-inspector-heading">
            <div className="flex items-center justify-between gap-2">
              <h2 id="demo-inspector-heading" className="text-sm font-semibold text-[var(--ov-navy)]">
                Inspect Sample Verdict Layouts (DEMO)
              </h2>
              <span className="border border-[var(--ov-border-strong)] px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-[var(--ov-text-muted)]">
                DEMO
              </span>
            </div>
            <p className="text-xs text-[var(--ov-text-muted)]">
              Preview how each server verdict renders without calling live AI models or saving records.
            </p>
            <div className="flex flex-wrap gap-2">
              {DEMO_VERDICTS.map((v) => (
                <button
                  key={v}
                  type="button"
                  onClick={() => handleDemoInspect(v)}
                  className="min-h-[34px] rounded border border-[var(--ov-border)] bg-[var(--ov-surface)] px-2.5 py-1 text-xs font-medium text-[var(--ov-navy)] hover:bg-[var(--ov-bg)]"
                >
                  {v}
                </button>
              ))}
            </div>
          </section>
        </div>
      </div>

      {errorMessage && (
        <ErrorState
          title="Analysis did not complete"
          message={errorMessage}
          onRetry={() => void runAnalysis()}
        />
      )}

      {result && (
        <AnalyzerResult
          result={result}
          onReviewQueueAction={(r) =>
            toast.success(
              r.isDemo
                ? 'DEMO preview: conditional approval flow verified (no database write).'
                : 'Added to conditional review queue.'
            )
          }
          onConfirmEligibleSave={() =>
            toast.success('Save confirmation handed off to backend validation.')
          }
        />
      )}
    </div>
  );
}
