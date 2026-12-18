import { authenticatedFetch } from './api';
import type {
  AnalysisStageState,
  AnalyzerInputPayload,
  AnalyzerRunResponse,
  AnalyzerResultData,
  EligibilityVerdict,
} from '../types/analyzer.types';

export const ANALYSIS_STAGE_DEFINITIONS: { id: AnalysisStageState['id']; label: string }[] = [
  { id: 'source_retrieval', label: 'Source retrieval' },
  { id: 'official_source_verification', label: 'Official-source verification' },
  { id: 'requirements_extraction', label: 'Requirements extraction' },
  { id: 'profile_matching', label: 'Profile matching' },
  { id: 'eligibility_evaluation', label: 'Eligibility evaluation' },
  { id: 'structured_report_preparation', label: 'Structured report preparation' },
];

export function createInitialAnalysisStages(activeFirstStage = false): AnalysisStageState[] {
  return ANALYSIS_STAGE_DEFINITIONS.map((stage, idx) => ({
    id: stage.id,
    label: stage.label,
    status: activeFirstStage && idx === 0 ? 'in_progress' : 'pending',
    confirmedByBackend: false,
  }));
}

export class AnalyzerServiceError extends Error {
  constructor(
    public code: 'VALIDATION' | 'ENDPOINT_UNAVAILABLE' | 'HTTP_ERROR' | 'ABORTED',
    message: string,
    public status?: number
  ) {
    super(message);
    this.name = 'AnalyzerServiceError';
  }
}

export function validateAnalyzerInput(input: {
  url: string;
  announcementText: string;
  file: File | null;
}): string | null {
  const hasUrl = Boolean(input.url.trim());
  const hasText = Boolean(input.announcementText.trim());
  const hasFile = Boolean(input.file);

  if (!hasUrl && !hasText && !hasFile) {
    return 'Provide an opportunity URL, upload a PDF/image, or paste announcement text.';
  }

  if (hasUrl) {
    try {
      const parsed = new URL(input.url.trim());
      if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
        return 'Opportunity URL must start with http:// or https://.';
      }
    } catch {
      return 'Enter a valid Opportunity URL.';
    }
  }

  return null;
}

/**
 * Typed contract for future V2 backend analyzer endpoint (/api/v2/analyze).
 * Never simulates successful verification or writes opportunity records.
 */
export async function submitAnalysisRun(
  token: string | null,
  payload: AnalyzerInputPayload,
  signal?: AbortSignal
): Promise<AnalyzerRunResponse> {
  if (!token) {
    throw new AnalyzerServiceError('HTTP_ERROR', 'Authentication is required to run backend analysis.', 401);
  }

  let res: Response;
  try {
    res = await authenticatedFetch('/v2/analyze', {
      method: 'POST',
      token,
      signal,
      body: JSON.stringify(payload),
    });
  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError') {
      throw new AnalyzerServiceError('ABORTED', 'Analysis run cancelled by user.');
    }
    throw new AnalyzerServiceError(
      'ENDPOINT_UNAVAILABLE',
      'Backend AI Analyzer endpoint (/api/v2/analyze) is unreachable or not yet deployed.'
    );
  }

  if (res.status === 404 || res.status === 501) {
    throw new AnalyzerServiceError(
      'ENDPOINT_UNAVAILABLE',
      'Backend V2 AI Analyzer service (/api/v2/analyze) is not enabled yet. Use a DEMO sample below to inspect the UI contract.',
      res.status
    );
  }

  if (!res.ok) {
    const body = (await res.json().catch(() => ({}))) as { error?: string };
    throw new AnalyzerServiceError(
      'HTTP_ERROR',
      body.error ?? `Analysis request failed (${res.status}).`,
      res.status
    );
  }

  return res.json() as Promise<AnalyzerRunResponse>;
}

/**
 * Typed polling contract for checking backend-confirmed stage progress.
 */
export async function getAnalysisRunStatus(
  token: string,
  runId: string,
  signal?: AbortSignal
): Promise<AnalyzerRunResponse> {
  const res = await authenticatedFetch(`/v2/analyze/${encodeURIComponent(runId)}`, {
    method: 'GET',
    token,
    signal,
  });

  if (!res.ok) {
    const body = (await res.json().catch(() => ({}))) as { error?: string };
    throw new AnalyzerServiceError('HTTP_ERROR', body.error ?? res.statusText, res.status);
  }

  return res.json() as Promise<AnalyzerRunResponse>;
}

/**
 * Explicitly labeled DEMO fixtures for UI inspection only.
 * Never persisted to any database and never presented as verified live evidence.
 */
export function getDemoAnalyzerSample(verdict: EligibilityVerdict): AnalyzerResultData {
  const baseMeta = {
    requestedProvider: 'Automatic' as const,
    resolvedProvider: 'DEMO (No live AI call)',
    model: 'demo-fixture-v2',
    depth: 'Detailed' as const,
    startedAt: '2026-12-18T03:00:00Z',
    finishedAt: '2026-12-18T03:00:04Z',
    profileVersion: 'demo-profile-v1',
  };

  const commonSources = [
    {
      title: 'DEMO Official Programme Call Page',
      url: 'https://example.edu/scholarships/official-call',
      verifiedAt: '2026-12-18T03:00:02Z',
    },
  ];

  if (verdict === 'Not Eligible') {
    return {
      runId: 'demo-not-eligible',
      isDemo: true,
      demoNotice: 'DEMO PREVIEW — Illustrative fixture only. No live verification or database write occurred.',
      verdict: 'Not Eligible',
      disqualifyingReason:
        'Applicant citizenship does not match the mandatory host-region nationality rule stated on the official call page.',
      researchFit: 'Moderate',
      researchFitRationale: 'Research topic aligns with host lab, but mandatory nationality rule fails.',
      opportunity: {
        institution: 'Example Nordic Institute (DEMO)',
        country: 'Sweden',
        programme: 'Nordic Mobility PhD Grant (DEMO)',
        funding: 'SEK 32,000/month stipend',
        duration: '36 months',
        startDate: '2027-09-01',
        deadline: '2027-02-15T23:59:00+01:00',
        timeZone: 'Europe/Stockholm (CET)',
        daysRemaining: 59,
        officialApplicationLink: 'https://example.edu/apply',
        isOpen: true,
      },
      criteria: [
        {
          id: 'c1',
          requirement: 'Citizenship',
          officialRule: 'Must hold EU/EEA or Swiss citizenship at time of application.',
          matchingProfileEvidence: 'Profile citizenship: Non-EU/EEA.',
          outcome: 'Unmet',
          supportingSourceUrl: 'https://example.edu/scholarships/official-call#eligibility',
        },
      ],
      fundingAndFees: {
        fundingSummary: 'Monthly living stipend',
        applicationFee: 'None stated',
        tuitionCoverage: 'Covered for eligible candidates',
        stipendDetails: 'SEK 32,000/month gross',
      },
      missingRequirements: [],
      prioritizedActions: [],
      officialSources: commonSources,
      verifiedAt: '2026-12-18T03:00:02Z',
      metadata: baseMeta,
    };
  }

  if (verdict === 'Expired') {
    return {
      runId: 'demo-expired',
      isDemo: true,
      demoNotice: 'DEMO PREVIEW — Illustrative fixture only. No live verification or database write occurred.',
      verdict: 'Expired',
      researchFit: 'Strong',
      researchFitRationale: 'Strong domain overlap, but the 2026 intake closed prior to today.',
      opportunity: {
        institution: 'Example Alpine University (DEMO)',
        country: 'Switzerland',
        programme: 'Master Excellence Fellowship (DEMO)',
        funding: 'CHF 12,000/semester + tuition waiver',
        duration: '24 months',
        startDate: '2027-09-14',
        deadline: '2026-11-30T23:59:00+01:00',
        timeZone: 'Europe/Zurich (CET)',
        daysRemaining: -18,
        officialApplicationLink: null,
        isOpen: false,
        closedDate: '2026-11-30T23:59:00+01:00',
      },
      criteria: [],
      fundingAndFees: {
        fundingSummary: 'Semester stipend + tuition waiver',
        applicationFee: 'CHF 150',
        tuitionCoverage: '100% tuition waiver',
        stipendDetails: 'CHF 12,000 per semester',
      },
      missingRequirements: [],
      prioritizedActions: [],
      officialSources: commonSources,
      verifiedAt: '2026-12-18T03:00:02Z',
      metadata: baseMeta,
    };
  }

  if (verdict === 'Unverified') {
    return {
      runId: 'demo-unverified',
      isDemo: true,
      demoNotice: 'DEMO PREVIEW — Illustrative fixture only. No live verification or database write occurred.',
      verdict: 'Unverified',
      unverifiedMissingEvidence: [
        'Official host-institution call page could not be retrieved or lacks a 2026/2027 deadline.',
        'Official fee and language threshold table was not found in the supplied text.',
      ],
      researchFit: 'Moderate',
      researchFitRationale: 'Partial description suggests fit, pending official call rules.',
      opportunity: {
        institution: 'Unverified Source (DEMO)',
        country: 'Not stated / not verified',
        programme: 'Graduate Research Award (DEMO)',
        funding: 'Not stated / not verified',
        duration: 'Not stated / not verified',
        startDate: null,
        deadline: null,
        timeZone: null,
        daysRemaining: null,
        officialApplicationLink: null,
        isOpen: false,
      },
      criteria: [
        {
          id: 'u1',
          requirement: 'Official deadline & open intake',
          officialRule: 'Not stated / not verified',
          matchingProfileEvidence: 'Requires official call URL',
          outcome: 'Not Evidenced',
          supportingSourceUrl: null,
        },
      ],
      fundingAndFees: {
        fundingSummary: 'Not stated / not verified',
        applicationFee: 'Not stated / not verified',
        tuitionCoverage: 'Not stated / not verified',
        stipendDetails: 'Not stated / not verified',
      },
      missingRequirements: ['Official call URL with published deadline and eligibility criteria'],
      prioritizedActions: [
        {
          id: 'ua1',
          title: 'Locate and supply the official university/funder call URL',
          priority: 'High',
          dueDate: null,
          dateType: 'Internal',
        },
      ],
      officialSources: [],
      verifiedAt: null,
      metadata: baseMeta,
    };
  }

  if (verdict === 'Conditionally Eligible') {
    return {
      runId: 'demo-conditional',
      isDemo: true,
      demoNotice: 'DEMO PREVIEW — Illustrative fixture only. No live verification or database write occurred.',
      verdict: 'Conditionally Eligible',
      researchFit: 'Strong',
      researchFitRationale: 'Research background matches host group priorities; official IELTS proof is pending.',
      opportunity: {
        institution: 'University of Cambridge (DEMO)',
        country: 'United Kingdom',
        programme: 'Gates Cambridge International Scholarship (DEMO)',
        funding: 'Full cost of study + £21,000/year stipend',
        duration: '36–48 months',
        startDate: '2027-10-01',
        deadline: '2027-01-07T12:00:00Z',
        timeZone: 'Europe/London (GMT)',
        daysRemaining: 20,
        officialApplicationLink: 'https://example.edu/gates-apply',
        isOpen: true,
      },
      criteria: [
        {
          id: 'cc1',
          requirement: 'Academic Degree',
          officialRule: 'First-class or strong upper second-class degree equivalent.',
          matchingProfileEvidence: 'MSc GPA 3.85/4.0 verified in Academic Profile.',
          outcome: 'Met',
          supportingSourceUrl: 'https://example.edu/scholarships/official-call#academic',
        },
        {
          id: 'cc2',
          requirement: 'English Proficiency',
          officialRule: 'IELTS Academic 7.5 overall (min 7.0 per band).',
          matchingProfileEvidence: 'No verified IELTS score sheet in profile (EnglishScore cannot be inferred).',
          outcome: 'Not Evidenced',
          supportingSourceUrl: 'https://example.edu/scholarships/official-call#english',
        },
      ],
      fundingAndFees: {
        fundingSummary: 'Full tuition, maintenance, airfare, and visa health surcharge',
        applicationFee: '£50 departmental fee',
        tuitionCoverage: '100% University Composition Fee',
        stipendDetails: '£21,000/year maintenance allowance',
      },
      missingRequirements: ['Official IELTS Academic 7.5 certificate uploaded before portal cutoff'],
      prioritizedActions: [
        {
          id: 'ca1',
          title: 'Book and upload official IELTS Academic test result',
          priority: 'High',
          dueDate: '2026-12-28',
          dateType: 'Internal',
        },
        {
          id: 'ca2',
          title: 'Approve conditional tracking before creating active tasks',
          priority: 'High',
          dueDate: '2026-12-22',
          dateType: 'Internal',
        },
      ],
      officialSources: commonSources,
      verifiedAt: '2026-12-18T03:00:02Z',
      metadata: baseMeta,
    };
  }

  return {
    runId: 'demo-eligible',
    isDemo: true,
    demoNotice: 'DEMO PREVIEW — Illustrative fixture only. No live verification or database write occurred.',
    verdict: 'Eligible',
    researchFit: 'Strong',
    researchFitRationale: 'Direct overlap between applicant ML/robotics track and funded lab call.',
    opportunity: {
      institution: 'ETH Zurich (DEMO)',
      country: 'Switzerland',
      programme: 'Excellence Scholarship & Opportunity Programme (DEMO)',
      funding: 'CHF 12,000/semester + full tuition waiver',
      duration: '24 months',
      startDate: '2027-09-15',
      deadline: '2027-01-15T23:59:00+01:00',
      timeZone: 'Europe/Zurich (CET)',
      daysRemaining: 28,
      officialApplicationLink: 'https://example.edu/eth-esop-apply',
      isOpen: true,
    },
    criteria: [
      {
        id: 'ec1',
        requirement: 'Bachelor Degree Ranking',
        officialRule: 'Top 10% of graduating cohort with strong academic transcript.',
        matchingProfileEvidence: 'BSc Honours, Top 5% rank evidenced in Academic Profile.',
        outcome: 'Met',
        supportingSourceUrl: 'https://example.edu/scholarships/official-call#rank',
      },
      {
        id: 'ec2',
        requirement: 'Research Pre-Proposal & References',
        officialRule: 'Independent Master thesis pre-proposal + two academic references.',
        matchingProfileEvidence: 'Draft proposal & 2 academic referees listed in profile.',
        outcome: 'Met',
        supportingSourceUrl: 'https://example.edu/scholarships/official-call#docs',
      },
    ],
    fundingAndFees: {
      fundingSummary: 'Living and study grant + tuition waiver',
      applicationFee: 'CHF 150',
      tuitionCoverage: '100% tuition fee waiver',
      stipendDetails: 'CHF 12,000 per semester',
    },
    missingRequirements: [],
    prioritizedActions: [
      {
        id: 'ea1',
        title: 'Request two academic recommendation letters via portal',
        priority: 'High',
        dueDate: '2027-01-05',
        dateType: 'Internal',
      },
      {
        id: 'ea2',
        title: 'Submit final Master thesis pre-proposal and pay CHF 150 fee',
        priority: 'High',
        dueDate: '2027-01-15',
        dateType: 'Official',
      },
    ],
    officialSources: commonSources,
    verifiedAt: '2026-12-18T03:00:02Z',
    metadata: baseMeta,
  };
}
