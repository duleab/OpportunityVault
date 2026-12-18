export type AnalyzerProviderOption = 'OpenAI' | 'Gemini' | 'Automatic';
export type AnalysisDepthOption = 'Standard' | 'Detailed';

export type AnalysisStageId =
  | 'source_retrieval'
  | 'official_source_verification'
  | 'requirements_extraction'
  | 'profile_matching'
  | 'eligibility_evaluation'
  | 'structured_report_preparation';

export type AnalysisStageStatus =
  | 'pending'
  | 'in_progress'
  | 'completed'
  | 'failed'
  | 'blocked';

export interface AnalysisStageState {
  id: AnalysisStageId;
  label: string;
  status: AnalysisStageStatus;
  confirmedByBackend: boolean;
  detail?: string;
  completedAt?: string;
}

export type EligibilityVerdict =
  | 'Eligible'
  | 'Conditionally Eligible'
  | 'Not Eligible'
  | 'Expired'
  | 'Unverified';

export type ResearchFitLevel = 'Strong' | 'Moderate' | 'Weak';
export type CriterionOutcome = 'Met' | 'Not Evidenced' | 'Unmet';

export interface CriterionComparison {
  id: string;
  requirement: string;
  officialRule: string;
  matchingProfileEvidence: string;
  outcome: CriterionOutcome;
  supportingSourceUrl: string | null;
}

export interface PrioritizedActionItem {
  id: string;
  title: string;
  priority: 'High' | 'Medium' | 'Low';
  dueDate: string | null;
  dateType: 'Official' | 'Internal';
}

export interface OfficialSourceRecord {
  title: string;
  url: string;
  verifiedAt: string;
}

export interface AnalyzerInputPayload {
  url: string;
  announcementText: string;
  attachmentName?: string;
  attachmentMimeType?: string;
  attachmentSizeBytes?: number;
  provider: AnalyzerProviderOption;
  depth: AnalysisDepthOption;
}

export interface AnalyzerResultData {
  runId: string;
  isDemo: boolean;
  demoNotice?: string;

  // A. Eligibility verdict
  verdict: EligibilityVerdict;
  disqualifyingReason?: string;
  unverifiedMissingEvidence?: string[];

  // B. Research fit
  researchFit: ResearchFitLevel;
  researchFitRationale: string;

  // C. Opportunity information
  opportunity: {
    institution: string;
    country: string;
    programme: string;
    funding: string;
    duration: string;
    startDate: string | null;
    deadline: string | null;
    timeZone: string | null;
    daysRemaining: number | null;
    officialApplicationLink: string | null;
    isOpen: boolean;
    closedDate?: string | null;
  };

  // D. Criterion-by-criterion comparison
  criteria: CriterionComparison[];

  // E. Funding and fees
  fundingAndFees: {
    fundingSummary: string;
    applicationFee: string;
    tuitionCoverage: string;
    stipendDetails: string;
  };

  // F. Missing requirements
  missingRequirements: string[];

  // G. Prioritized actions and due dates (also used as task preview when eligible)
  prioritizedActions: PrioritizedActionItem[];

  // H. Official sources and verification time
  officialSources: OfficialSourceRecord[];
  verifiedAt: string | null;

  // I. AI provider and analysis run metadata
  metadata: {
    requestedProvider: AnalyzerProviderOption;
    resolvedProvider: string;
    model: string;
    depth: AnalysisDepthOption;
    startedAt: string;
    finishedAt: string;
    profileVersion?: string;
  };
}

export interface AnalyzerRunResponse {
  runId: string;
  status: 'running' | 'completed' | 'failed';
  stages: AnalysisStageState[];
  result?: AnalyzerResultData;
  errorMessage?: string;
}
