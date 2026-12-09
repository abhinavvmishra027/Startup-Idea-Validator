export interface UserProfile {
  name: string;
  email: string;
  role: string;
}

export interface AuthState {
  isAuthenticated: boolean;
  isDemoMode: boolean;
  user: UserProfile | null;
}

export interface StartupIdea {
  id: string;
  name: string;
  industry: string;
  problemDescription: string;
  targetAudience: string;
  proposedSolution: string;
  currentAlternatives: string;
  whyImportant: string;
  geographicMarket: string;
  createdAt: string;
  updatedAt: string;
}

export interface IdeaDraft {
  name: string;
  industry: string;
  problemDescription: string;
  targetAudience: string;
  proposedSolution: string;
  currentAlternatives: string;
  whyImportant: string;
  geographicMarket: string;
  savedAt: string;
}

export interface IdeaAnalysis {
  id: string;
  ideaId: string;
  engine: 'demo' | 'gemini';
  generatedAt: string;
  problemClarity: string;
  targetCustomerAnalysis: string;
  customerPainPoints: string[];
  existingAlternativesAnalysis: string;
  proposedSolutionAssessment: string;
  keyAssumptions: string[];
  potentialRisks: string[];
  missingInformation: string[];
  suggestedExperiments: Array<{
    title: string;
    method: string;
    goal: string;
  }>;
}

export interface ProblemCanvas {
  ideaId: string;
  customerSegment: string;
  problemStatement: string;
  existingAlternatives: string;
  proposedSolution: string;
  keyAssumptions: string[];
  expectedOutcomes: string[];
  evidenceCollected: string[];
  unansweredQuestions: string[];
  updatedAt: string;
}

export interface CompetitorEntry {
  id: string;
  ideaId: string;
  name: string;
  productDescription: string;
  targetCustomers: string;
  pricingInfo: string;
  strengths: string;
  weaknesses: string;
  differentiation: string;
  priceScore: number; // 1 (Low cost) to 10 (Premium)
  focusScore: number; // 1 (Broad/General) to 10 (Niche/Specialized)
  createdAt: string;
}

export const INTERVIEW_THEMES = [
  'Problem Understanding',
  'Existing Behavior',
  'Current Alternatives',
  'Problem Frequency',
  'Financial / Time Impact',
  'Previous Attempts',
  'Desired Improvements',
] as const;

export type InterviewTheme = (typeof INTERVIEW_THEMES)[number];

export interface InterviewQuestion {
  id: string;
  ideaId: string;
  question: string;
  theme: InterviewTheme;
  createdAt: string;
}

export type InterviewStatus = 'Planned' | 'Completed';

export interface InterviewSession {
  id: string;
  ideaId: string;
  participantLabel: string;
  participantSegment: string;
  scheduledDate: string;
  status: InterviewStatus;
  notes: string;
  responses: Record<string, string>;
  createdAt: string;
  updatedAt: string;
}

export const VALIDATION_STATUSES = [
  'Not tested',
  'Testing',
  'Supported by evidence',
  'Challenged by evidence',
] as const;

export type ValidationStatus = (typeof VALIDATION_STATUSES)[number];
export type ConfidenceLevel = 'Low' | 'Medium' | 'High';

export interface ValidationItem {
  id: string;
  ideaId: string;
  assumption: string;
  hypothesis: string;
  evidenceRequired: string;
  experimentDesign: string;
  observations: string;
  results: string;
  confidenceLevel: ConfidenceLevel;
  nextActions: string;
  status: ValidationStatus;
  updatedAt: string;
}

export interface ActivityLogItem {
  id: string;
  ideaId?: string;
  ideaName?: string;
  action: string;
  module: string;
  timestamp: string;
}

export interface TargetCustomerProfile {
  primaryBeachhead: string;
  secondarySegments: string[];
  buyerVsUser: string;
  triggerEvents: string[];
  whereToFindThem: string[];
  disqualifyingTraits: string[];
}

export type ValidationScoreBand =
  | 'Very Early Validation'
  | 'Needs More Validation'
  | 'Some Promising Evidence'
  | 'Strong Validation Evidence'
  | 'Very Strong Validation Evidence';

export type FinalValidationVerdictStatus = ValidationScoreBand;

export type ValidationScoreCategoryId =
  | 'problemValidation'
  | 'customerInterest'
  | 'solutionValidation'
  | 'marketCompetitorResearch'
  | 'validationExperiments';

export interface ValidationScoreCategory {
  id: ValidationScoreCategoryId;
  code: 'A' | 'B' | 'C' | 'D' | 'E';
  name: string;
  description: string;
  score: number;
  maxScore: number;
  summary: string;
  supportingEvidence: string[];
  missingEvidence: string[];
  improvementTip: string;
}

export interface ValidationScoreBreakdown {
  totalScore: number;
  maxScore: 100;
  status: ValidationScoreBand;
  confidenceLevel: ConfidenceLevel;
  isPreliminary: boolean;
  preliminaryReason: string | null;
  categories: ValidationScoreCategory[];
  positiveFactors: string[];
  limitingFactors: string[];
  missingEvidence: string[];
  recommendations: string[];
  methodologyRules: string[];
  metrics: {
    qualityCompletedInterviews: number;
    emptyOrPlannedInterviews: number;
    uniqueSegments: number;
    supportedExperiments: number;
    challengedExperiments: number;
    untestedOrNoResultsExperiments: number;
    qualityCompetitors: number;
    canvasEvidenceCount: number;
  };
}

export interface FinalReportDetailedSections {
  executiveSummary: {
    startupName: string;
    startupIdea: string;
    problemBeingSolved: string;
    proposedSolution: string;
    targetCustomers: string;
    overallAssessment: string;
  };
  problemValidation: {
    problemDescription: string;
    customerPainPoints: string[];
    interviewEvidenceSummary: string[];
    isProblemSignificant: string;
    remainingAssumptions: string[];
  };
  solutionAnalysis: {
    proposedSolution: string;
    howItSolvesProblem: string;
    mainFeatures: string[];
    benefits: string[];
    limitations: string[];
  };
  customerInterviewAnalysis: {
    commonPainPoints: string[];
    repeatedPatterns: string[];
    positiveFeedback: string[];
    negativeFeedback: string[];
    customerInterestLevel: string;
  };
  validationTrackerAnalysis: {
    resultsAndObservationsSummary: string;
    validatedAssumptions: string[];
    invalidatedAssumptions: string[];
    untestedAssumptions: string[];
  };
  competitorAnalysis: {
    comparisonSummary: string;
    differentiationOpportunities: string[];
  };
  marketOpportunity: {
    targetSegment: string;
    customerNeeds: string[];
    potentialOpportunity: string;
    assumptionsAndLimitations: string[];
  };
  risksAndChallenges: {
    productRisks: string[];
    marketRisks: string[];
    customerAdoptionRisks: string[];
    competitorRisks: string[];
    technicalOperationalRisks: string[];
  };
  aiRecommendations: {
    whatToImprove: string[];
    whatToTestNext: string[];
    unverifiedAssumptions: string[];
    howFeedbackImprovesProduct: string[];
    founderPriorities: string[];
  };
  verdict: {
    validationScore: number;
    status: FinalValidationVerdictStatus;
    supportingEvidence: string[];
    majorWeaknesses: string[];
    confidenceLevel: ConfidenceLevel;
    isPreliminary: boolean;
    verdictExplanation: string;
    scoreBreakdown?: ValidationScoreBreakdown;
  };
  nextSteps: {
    immediate: string[];
    shortTerm: string[];
    longTerm: string[];
  };
}

export interface ValidationReportSnapshot {
  id: string;
  ideaId: string;
  evidenceStrength: 'Early / Unverified' | 'Emerging Signal' | 'Mixed / Pivoting' | 'Strong Signal';
  executiveSummary: string;
  keyFindings: string[];
  criticalGaps: string[];
  recommendedNextSteps: string[];
  generatedAt: string;
  detailedSections?: FinalReportDetailedSections;
}

export type EvidenceClassification =
  | 'Supporting evidence'
  | 'Contradictory evidence'
  | 'Neutral observation'
  | 'Insufficient evidence';

export interface InterviewEvidenceItem {
  evidenceId: string;
  sourceRefId: string;
  ideaId: string;
  interviewId: string;
  participantId: string;
  participantLabel: string;
  participantSegment: string;
  questionId: string;
  originalQuestion: string;
  exactResponse: string;
  supportingQuotation: string;
  associatedPainPointIds: string[];
  associatedAssumptionIds: string[];
  classification: EvidenceClassification;
  sentimentOrSignal: string;
  isExpressedEmotion: boolean;
  analysisTimestamp: string;
}

export interface RecurringPainPoint {
  painPointId: string;
  title: string;
  description: string;
  participantCount: number;
  relevantParticipantsTotal: number;
  percentage: number;
  affectedSegments: string[];
  participantIds: string[];
  interviewIds: string[];
  questionIds: string[];
  supportingEvidenceIds: string[];
  contradictoryEvidenceIds: string[];
  aiInterpretation: string;
  confidence: 'low' | 'medium' | 'high';
  limitations: string[];
}

export interface ParticipantComparisonRow {
  interviewId: string;
  participantId: string;
  participantLabel: string;
  participantRole: string;
  customerSegment: string;
  scheduledDate: string;
  questionsAnswered: number;
  totalQuestions: number;
  problemsExperienced: string[];
  problemFrequency: string;
  existingToolsUsed: string[];
  currentWorkarounds: string[];
  dissatisfactionPoints: string[];
  featureRequests: string[];
  adoptionWillingness: string;
  contradictoryFeedback: string[];
  behavioralSignals: {
    frustration: string[];
    workarounds: string[];
    timeCost: string[];
    financialImpact: string[];
    unmetNeeds: string[];
  };
  evidenceIds: string[];
}

export interface SegmentInsight {
  segment: string;
  participantCount: number;
  interviewIds: string[];
  keyProblems: string[];
  commonWorkarounds: string[];
  adoptionBarriers: string[];
  summary: string;
  evidenceIds: string[];
}

export interface ContradictionItem {
  id: string;
  topic: string;
  description: string;
  sideA: {
    participantLabel: string;
    interviewId: string;
    evidenceId: string;
    statement: string;
  };
  sideB: {
    participantLabel: string;
    interviewId: string;
    evidenceId: string;
    statement: string;
  };
  implication: string;
}

export interface AssumptionEvaluation {
  assumptionId: string;
  originalAssumption: string;
  originalHypothesis: string;
  relevantParticipantsCount: number;
  supportingParticipants: string[];
  contradictingParticipants: string[];
  insufficientEvidenceParticipants: string[];
  supportPercentage: number;
  hypothesisThreshold: string;
  thresholdMet: boolean;
  recommendedStatus: ValidationStatus;
  evidenceIds: string[];
  supportingEvidenceIds: string[];
  contradictoryEvidenceIds: string[];
  missingInformation: string[];
  reasoning: string;
  limitations: string[];
}

export interface RecommendedExperiment {
  title: string;
  reason: string;
  targetSegment: string;
  experimentType: string;
  questionsToAsk: string[];
}

export interface InterviewInsightsDatasetStats {
  totalCompletedInterviews: number;
  eligibleInterviewsAnalyzed: number;
  excludedInterviews: number;
  uniqueParticipantsAnalyzed: number;
  segmentsRepresented: string[];
  totalQuestionsCount: number;
  answeredResponsesCount: number;
  missingResponsesCount: number;
  sampleSizeWarning: string | null;
}

export interface InterviewInsightsReport {
  id: string;
  ideaId: string;
  ideaName: string;
  scopeLabel: string;
  selectedInterviewIds: string[];
  filtersApplied: {
    ideaId: string;
    segment: string;
    dateFrom: string;
    dateTo: string;
  };
  generatedAt: string;
  dataset: InterviewInsightsDatasetStats;
  analysisSummary: string;
  methodologyNote: string;
  evidenceItems: InterviewEvidenceItem[];
  recurringPainPoints: RecurringPainPoint[];
  participantComparisons: ParticipantComparisonRow[];
  segmentInsights: SegmentInsight[];
  problemBreakdown: {
    shared: Array<{ title: string; participantIds: string[]; evidenceIds: string[] }>;
    unique: Array<{ title: string; participantId: string; evidenceId: string }>;
    segmentSpecific: Array<{
      segment: string;
      title: string;
      participantIds: string[];
      evidenceIds: string[];
    }>;
  };
  contradictions: ContradictionItem[];
  sentimentBehavioralSummary: {
    expressedFrustrations: string[];
    repeatedWorkarounds: string[];
    timeConsumingActivities: string[];
    explicitFinancialImpacts: string[];
    unmetNeeds: string[];
    toolLimitations: string[];
    genuineInterestSignals: string[];
    methodologyCaveats: string[];
  };
  assumptionEvaluations: AssumptionEvaluation[];
  unansweredQuestions: string[];
  recommendedNextSteps: RecommendedExperiment[];
  verificationReport: {
    verifiedEvidenceCount: number;
    droppedUnverifiedReferencesCount: number;
    duplicateSubmissionsRemoved: number;
  };
}

export interface ValidationAuditEntry {
  id: string;
  validationId: string;
  ideaId: string;
  previousStatus: ValidationStatus;
  newStatus: ValidationStatus;
  recommendedByAi: ValidationStatus | null;
  confirmedBy: string;
  confirmedAt: string;
  reason: string;
  supportingEvidenceIds: string[];
  contradictoryEvidenceIds: string[];
  insightReportId?: string;
}

export interface ValidatorDatabase {
  ideas: StartupIdea[];
  analyses: IdeaAnalysis[];
  canvases: Record<string, ProblemCanvas>;
  canvasBackups: Record<string, ProblemCanvas>;
  competitors: CompetitorEntry[];
  questions: InterviewQuestion[];
  interviews: InterviewSession[];
  validations: ValidationItem[];
  reports?: ValidationReportSnapshot[];
  interviewInsights?: InterviewInsightsReport[];
  validationAudits?: ValidationAuditEntry[];
  activities: ActivityLogItem[];
  activeIdeaId: string | null;
}

export const INDUSTRIES = [
  'EdTech & Campus Tools',
  'B2B SaaS & Productivity',
  'HealthTech & Wellness',
  'FinTech & Student Finance',
  'Climate & Sustainability',
  'Marketplace & Local Commerce',
  'Developer Tools & AI Workflows',
  'Hardware & IoT',
  'Other',
] as const;
