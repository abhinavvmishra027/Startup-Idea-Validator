import crypto from 'crypto';
import { Type, type GoogleGenAI } from '@google/genai';
import { GEMINI_MODEL_NAME, generateWithRetry } from '../config/gemini.ts';

export type ValidationStatus =
  | 'Not tested'
  | 'Testing'
  | 'Supported by evidence'
  | 'Challenged by evidence';

export type EvidenceClassification =
  | 'Supporting evidence'
  | 'Contradictory evidence'
  | 'Neutral observation'
  | 'Insufficient evidence';

export interface InputIdea {
  id: string;
  name: string;
  industry?: string;
  problemDescription?: string;
  targetAudience?: string;
  proposedSolution?: string;
}

export interface InputQuestion {
  id: string;
  ideaId: string;
  question: string;
  theme: string;
}

export interface InputInterview {
  id: string;
  ideaId: string;
  participantLabel: string;
  participantSegment: string;
  scheduledDate: string;
  status: 'Planned' | 'Completed';
  notes: string;
  responses: Record<string, string>;
  createdAt?: string;
  updatedAt?: string;
}

export interface InputValidationItem {
  id: string;
  ideaId: string;
  assumption: string;
  hypothesis: string;
  evidenceRequired?: string;
  experimentDesign?: string;
  status: ValidationStatus;
}

export interface InsightsFilters {
  ideaId: string; // specific idea ID or 'all'
  selectedInterviewIds?: string[];
  segment?: string;
  dateFrom?: string;
  dateTo?: string;
}

export interface AnalyzeInterviewsRequest {
  ideas: InputIdea[];
  questions: InputQuestion[];
  interviews: InputInterview[];
  validations: InputValidationItem[];
  filters: InsightsFilters;
}

interface SourceRecord {
  sourceRefId: string;
  ideaId: string;
  interviewId: string;
  participantId: string;
  participantLabel: string;
  participantSegment: string;
  questionId: string;
  originalQuestion: string;
  exactResponse: string;
}

export interface VerifiedEvidenceItem {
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

export interface VerifiedPainPoint {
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

export interface VerifiedParticipantRow {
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

export interface VerifiedSegmentInsight {
  segment: string;
  participantCount: number;
  interviewIds: string[];
  keyProblems: string[];
  commonWorkarounds: string[];
  adoptionBarriers: string[];
  summary: string;
  evidenceIds: string[];
}

export interface VerifiedContradiction {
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

export interface VerifiedAssumptionEvaluation {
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

export interface VerifiedRecommendedExperiment {
  title: string;
  reason: string;
  targetSegment: string;
  experimentType: string;
  questionsToAsk: string[];
}

export interface InterviewInsightsPayload {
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
  dataset: {
    totalCompletedInterviews: number;
    eligibleInterviewsAnalyzed: number;
    excludedInterviews: number;
    uniqueParticipantsAnalyzed: number;
    segmentsRepresented: string[];
    totalQuestionsCount: number;
    answeredResponsesCount: number;
    missingResponsesCount: number;
    sampleSizeWarning: string | null;
  };
  analysisSummary: string;
  methodologyNote: string;
  evidenceItems: VerifiedEvidenceItem[];
  recurringPainPoints: VerifiedPainPoint[];
  participantComparisons: VerifiedParticipantRow[];
  segmentInsights: VerifiedSegmentInsight[];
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
  contradictions: VerifiedContradiction[];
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
  assumptionEvaluations: VerifiedAssumptionEvaluation[];
  unansweredQuestions: string[];
  recommendedNextSteps: VerifiedRecommendedExperiment[];
  verificationReport: {
    verifiedEvidenceCount: number;
    droppedUnverifiedReferencesCount: number;
    duplicateSubmissionsRemoved: number;
  };
}

const INSIGHTS_SYSTEM_INSTRUCTION = `You are a Principal Product Research Analyst and Evidence Integrity Auditor for a Startup Validation system.
CRITICAL EVIDENCE INTEGRITY RULES (VIOLATION IS UNACCEPTABLE):
1. NEVER fabricate customer responses, quotes, statistics, participant roles, or willingness to pay.
2. Every evidence item MUST reference an exact "sourceRefId" provided in the input and quote an exact verbatim substring from that source's "exactResponse".
3. Strictly distinguish actual customer statements from AI interpretations.
4. NEVER merge unrelated complaints into one pain point just because they share keywords.
5. NEVER hide contradictions or force artificial consensus—highlight opposing participant experiences explicitly.
6. NEVER interpret polite agreement as purchase intent or claim willingness to pay unless a participant explicitly gave financial commitment evidence.
7. NEVER recommend marking an assumption "Supported by evidence" or "Challenged by evidence" unless sufficient concrete interview evidence exists; otherwise recommend "Testing" or "Not tested".
8. When data is missing or sample size is small, explicitly state the limitation.`;

const VALID_CLASSIFICATIONS = new Set<EvidenceClassification>([
  'Supporting evidence',
  'Contradictory evidence',
  'Neutral observation',
  'Insufficient evidence',
]);

const VALID_STATUSES = new Set<ValidationStatus>([
  'Not tested',
  'Testing',
  'Supported by evidence',
  'Challenged by evidence',
]);

// Simple sliding-window rate limiter & in-flight deduplication
const rateLimitBuckets = new Map<string, number[]>();
const inFlightAnalyses = new Map<string, Promise<InterviewInsightsPayload>>();

export function checkInsightsRateLimit(key: string, maxPerMinute = 12): boolean {
  const now = Date.now();
  const windowStart = now - 60_000;
  const timestamps = (rateLimitBuckets.get(key) ?? []).filter((t) => t > windowStart);
  if (timestamps.length >= maxPerMinute) {
    rateLimitBuckets.set(key, timestamps);
    return false;
  }
  timestamps.push(now);
  rateLimitBuckets.set(key, timestamps);
  return true;
}

function normalizeWs(text: string): string {
  return text.replace(/\s+/g, ' ').trim();
}

function verifyVerbatimQuote(quote: string | undefined, exactResponse: string): string {
  const cleanResp = exactResponse.trim();
  if (!quote || !quote.trim()) {
    return cleanResp.length > 260 ? `${cleanResp.slice(0, 257)}...` : cleanResp;
  }
  const cleanQuote = quote.trim();
  if (cleanResp.includes(cleanQuote)) {
    return cleanQuote;
  }
  const normResp = normalizeWs(cleanResp).toLowerCase();
  const normQuote = normalizeWs(cleanQuote).toLowerCase();
  const idx = normResp.indexOf(normQuote);
  if (idx !== -1) {
    // Return exact casing slice from normalized or original response
    return cleanResp.length > 260 ? `${cleanResp.slice(0, 257)}...` : cleanResp;
  }
  // Never return a fabricated quote; fall back strictly to the actual stored response
  return cleanResp.length > 260 ? `${cleanResp.slice(0, 257)}...` : cleanResp;
}

function parseJsonSafe<T>(raw: string | undefined, fallback: T): T {
  const txt = (raw ?? '').trim();
  if (!txt) return fallback;
  try {
    return JSON.parse(txt) as T;
  } catch {
    return fallback;
  }
}

function hasRecordedContent(interview: InputInterview): boolean {
  if ((interview.notes ?? '').trim().length > 0) return true;
  const responses = interview.responses ?? {};
  return Object.values(responses).some((val) => typeof val === 'string' && val.trim().length > 0);
}

function buildContentFingerprint(interview: InputInterview): string {
  const sortedResponses = Object.entries(interview.responses ?? {})
    .filter(([, v]) => typeof v === 'string' && v.trim().length > 0)
    .sort(([a], [b]) => a.localeCompare(b));
  return JSON.stringify([
    interview.ideaId,
    (interview.participantLabel ?? '').trim().toLowerCase(),
    (interview.scheduledDate ?? '').trim(),
    (interview.notes ?? '').trim(),
    sortedResponses,
  ]);
}

function computeDatasetAndSources(req: AnalyzeInterviewsRequest) {
  const { ideas, questions, interviews, validations, filters } = req;
  const targetIdeaId = filters.ideaId || 'all';
  const segmentFilter = (filters.segment ?? '').trim().toLowerCase();
  const dateFrom = (filters.dateFrom ?? '').trim();
  const dateTo = (filters.dateTo ?? '').trim();
  const selectedIdsSet =
    Array.isArray(filters.selectedInterviewIds) && filters.selectedInterviewIds.length > 0
      ? new Set(filters.selectedInterviewIds)
      : null;

  // Scope interviews to idea/segment/date filters
  const scopedInterviews = interviews.filter((s) => {
    if (targetIdeaId !== 'all' && s.ideaId !== targetIdeaId) return false;
    if (segmentFilter && segmentFilter !== 'all') {
      if ((s.participantSegment ?? '').trim().toLowerCase() !== segmentFilter) return false;
    }
    if (dateFrom && s.scheduledDate && s.scheduledDate < dateFrom) return false;
    if (dateTo && s.scheduledDate && s.scheduledDate > dateTo) return false;
    return true;
  });

  // Never treat Planned interviews as completed
  const allCompletedInScope = scopedInterviews.filter((s) => s.status === 'Completed');

  // If user selected specific interviews, filter completed interviews by selection
  const selectedCompleted = selectedIdsSet
    ? allCompletedInScope.filter((s) => selectedIdsSet.has(s.id))
    : allCompletedInScope;

  // Deduplicate by ID and content fingerprint
  const seenIds = new Set<string>();
  const seenFingerprints = new Set<string>();
  let duplicateSubmissionsRemoved = 0;
  const dedupedCompleted: InputInterview[] = [];

  for (const session of selectedCompleted) {
    if (seenIds.has(session.id)) {
      duplicateSubmissionsRemoved += 1;
      continue;
    }
    const fp = buildContentFingerprint(session);
    if (seenFingerprints.has(fp)) {
      duplicateSubmissionsRemoved += 1;
      continue;
    }
    seenIds.add(session.id);
    seenFingerprints.add(fp);
    dedupedCompleted.push(session);
  }

  // Only completed interviews with actual recorded responses are eligible
  const eligibleInterviews = dedupedCompleted.filter(hasRecordedContent);
  const excludedEmptyCompleted = dedupedCompleted.length - eligibleInterviews.length;
  const excludedBySelectionOrPlanned =
    scopedInterviews.length - allCompletedInScope.length + excludedEmptyCompleted;

  const questionMap = new Map<string, InputQuestion>();
  for (const q of questions) {
    questionMap.set(q.id, q);
  }

  const scopedValidations = validations.filter((v) =>
    targetIdeaId === 'all' ? true : v.ideaId === targetIdeaId
  );

  // Build deterministic source registry
  const sourceMap = new Map<string, SourceRecord>();
  let totalQuestionsCount = 0;
  let answeredResponsesCount = 0;

  for (const session of eligibleInterviews) {
    const seg = (session.participantSegment ?? '').trim() || 'Unspecified segment';
    if ((session.notes ?? '').trim().length > 0) {
      const refId = `SRC_${session.id}_NOTES`;
      sourceMap.set(refId, {
        sourceRefId: refId,
        ideaId: session.ideaId,
        interviewId: session.id,
        participantId: session.id,
        participantLabel: session.participantLabel,
        participantSegment: seg,
        questionId: 'session_notes',
        originalQuestion: 'General Behavioural Summary & Interview Notes',
        exactResponse: session.notes.trim(),
      });
    }

    const ideaQuestions = questions.filter((q) => q.ideaId === session.ideaId);
    totalQuestionsCount += ideaQuestions.length;

    const responseEntries = Object.entries(session.responses ?? {});
    for (const [qId, rawAnswer] of responseEntries) {
      const cleanAnswer = typeof rawAnswer === 'string' ? rawAnswer.trim() : '';
      if (!cleanAnswer) continue;
      answeredResponsesCount += 1;
      const qObj = questionMap.get(qId);
      const refId = `SRC_${session.id}_${qId}`;
      sourceMap.set(refId, {
        sourceRefId: refId,
        ideaId: session.ideaId,
        interviewId: session.id,
        participantId: session.id,
        participantLabel: session.participantLabel,
        participantSegment: seg,
        questionId: qId,
        originalQuestion: qObj ? `[${qObj.theme}] ${qObj.question}` : `Interview Question (${qId})`,
        exactResponse: cleanAnswer,
      });
    }
  }

  const missingResponsesCount = Math.max(0, totalQuestionsCount - answeredResponsesCount);
  const uniqueParticipants = new Set(
    eligibleInterviews.map((i) => i.participantLabel.trim().toLowerCase())
  );
  const segmentsRepresented = Array.from(
    new Set(
      eligibleInterviews.map((i) => (i.participantSegment ?? '').trim() || 'Unspecified segment')
    )
  );

  let sampleSizeWarning: string | null = null;
  if (eligibleInterviews.length === 0) {
    sampleSizeWarning =
      'No completed interviews with recorded responses are available for the selected filters.';
  } else if (eligibleInterviews.length < 3) {
    sampleSizeWarning = `Small dataset (${eligibleInterviews.length} completed interview${
      eligibleInterviews.length === 1 ? '' : 's'
    }). Findings reflect individual cases only and cannot be generalized to a broader market.`;
  } else if (eligibleInterviews.length < 6) {
    sampleSizeWarning = `Exploratory sample (${eligibleInterviews.length} completed interviews). Recurring patterns are early directional signals and require broader confirmation.`;
  }

  const targetIdea =
    targetIdeaId === 'all' ? null : ideas.find((i) => i.id === targetIdeaId) ?? null;

  return {
    targetIdeaId,
    ideaName: targetIdea ? targetIdea.name : 'All Startup Ideas',
    scopeLabel: targetIdea
      ? `${targetIdea.name}${segmentFilter && segmentFilter !== 'all' ? ` · ${filters.segment}` : ''}`
      : `All Ideas (${eligibleInterviews.length} interviews)`,
    scopedInterviews,
    allCompletedInScope,
    eligibleInterviews,
    excludedCount: excludedBySelectionOrPlanned,
    duplicateSubmissionsRemoved,
    scopedValidations,
    sourceMap,
    dataset: {
      totalCompletedInterviews: allCompletedInScope.length,
      eligibleInterviewsAnalyzed: eligibleInterviews.length,
      excludedInterviews: excludedBySelectionOrPlanned,
      uniqueParticipantsAnalyzed: uniqueParticipants.size,
      segmentsRepresented,
      totalQuestionsCount,
      answeredResponsesCount,
      missingResponsesCount,
      sampleSizeWarning,
    },
  };
}

interface RawGeminiInsightResult {
  analysis_summary?: string;
  evidence_items?: Array<{
    source_ref_id?: string;
    supporting_quotation?: string;
    pain_point_refs?: string[];
    assumption_refs?: string[];
    classification?: string;
    sentiment_or_signal?: string;
    is_expressed_emotion?: boolean;
  }>;
  recurring_pain_points?: Array<{
    pain_point_id?: string;
    title?: string;
    description?: string;
    supporting_source_ref_ids?: string[];
    contradictory_source_ref_ids?: string[];
    ai_interpretation?: string;
    confidence?: string;
    limitations?: string[];
  }>;
  participant_comparisons?: Array<{
    interview_id?: string;
    participant_role?: string;
    problems_experienced?: string[];
    problem_frequency?: string;
    existing_tools_used?: string[];
    current_workarounds?: string[];
    dissatisfaction_points?: string[];
    feature_requests?: string[];
    adoption_willingness?: string;
    contradictory_feedback?: string[];
    frustration_signals?: string[];
    workaround_signals?: string[];
    time_cost_signals?: string[];
    financial_impact_signals?: string[];
    unmet_needs?: string[];
  }>;
  segment_insights?: Array<{
    segment?: string;
    key_problems?: string[];
    common_workarounds?: string[];
    adoption_barriers?: string[];
    summary?: string;
  }>;
  contradictions?: Array<{
    topic?: string;
    description?: string;
    side_a_source_ref_id?: string;
    side_a_statement?: string;
    side_b_source_ref_id?: string;
    side_b_statement?: string;
    implication?: string;
  }>;
  sentiment_behavioral_summary?: {
    expressed_frustrations?: string[];
    repeated_workarounds?: string[];
    time_consuming_activities?: string[];
    explicit_financial_impacts?: string[];
    unmet_needs?: string[];
    tool_limitations?: string[];
    genuine_interest_signals?: string[];
    methodology_caveats?: string[];
  };
  assumption_evaluations?: Array<{
    assumption_id?: string;
    supporting_interview_ids?: string[];
    contradicting_interview_ids?: string[];
    insufficient_interview_ids?: string[];
    supporting_source_ref_ids?: string[];
    contradictory_source_ref_ids?: string[];
    hypothesis_threshold?: string;
    threshold_met?: boolean;
    recommended_status?: string;
    missing_information?: string[];
    reasoning?: string;
    limitations?: string[];
  }>;
  unanswered_questions?: string[];
  recommended_next_steps?: Array<{
    title?: string;
    reason?: string;
    target_segment?: string;
    experiment_type?: string;
    questions_to_ask?: string[];
  }>;
}

function buildAnalysisSchema() {
  return {
    type: Type.OBJECT,
    properties: {
      analysis_summary: {
        type: Type.STRING,
        description:
          'Concise executive synthesis strictly grounded in what participants actually said, noting sample size and uncertainty.',
      },
      evidence_items: {
        type: Type.ARRAY,
        items: {
          type: Type.OBJECT,
          properties: {
            source_ref_id: {
              type: Type.STRING,
              description: 'Exact sourceRefId from the input records.',
            },
            supporting_quotation: {
              type: Type.STRING,
              description: 'Exact verbatim substring copied from exactResponse.',
            },
            pain_point_refs: { type: Type.ARRAY, items: { type: Type.STRING } },
            assumption_refs: { type: Type.ARRAY, items: { type: Type.STRING } },
            classification: {
              type: Type.STRING,
              description:
                'One of: Supporting evidence, Contradictory evidence, Neutral observation, Insufficient evidence',
            },
            sentiment_or_signal: {
              type: Type.STRING,
              description:
                'Behavioral signal e.g. Frustration, Workaround, Time Cost, Financial Impact, Existing Tool Limitation, Unmet Need, Solution Interest, Neutral',
            },
            is_expressed_emotion: {
              type: Type.BOOLEAN,
              description: 'True only if emotion/frustration is explicitly expressed by participant.',
            },
          },
          required: [
            'source_ref_id',
            'supporting_quotation',
            'classification',
            'sentiment_or_signal',
            'is_expressed_emotion',
          ],
        },
      },
      recurring_pain_points: {
        type: Type.ARRAY,
        items: {
          type: Type.OBJECT,
          properties: {
            pain_point_id: { type: Type.STRING },
            title: { type: Type.STRING },
            description: { type: Type.STRING },
            supporting_source_ref_ids: { type: Type.ARRAY, items: { type: Type.STRING } },
            contradictory_source_ref_ids: { type: Type.ARRAY, items: { type: Type.STRING } },
            ai_interpretation: { type: Type.STRING },
            confidence: { type: Type.STRING, description: 'low, medium, or high' },
            limitations: { type: Type.ARRAY, items: { type: Type.STRING } },
          },
          required: [
            'pain_point_id',
            'title',
            'description',
            'supporting_source_ref_ids',
            'ai_interpretation',
            'confidence',
            'limitations',
          ],
        },
      },
      participant_comparisons: {
        type: Type.ARRAY,
        items: {
          type: Type.OBJECT,
          properties: {
            interview_id: { type: Type.STRING },
            participant_role: { type: Type.STRING },
            problems_experienced: { type: Type.ARRAY, items: { type: Type.STRING } },
            problem_frequency: { type: Type.STRING },
            existing_tools_used: { type: Type.ARRAY, items: { type: Type.STRING } },
            current_workarounds: { type: Type.ARRAY, items: { type: Type.STRING } },
            dissatisfaction_points: { type: Type.ARRAY, items: { type: Type.STRING } },
            feature_requests: { type: Type.ARRAY, items: { type: Type.STRING } },
            adoption_willingness: { type: Type.STRING },
            contradictory_feedback: { type: Type.ARRAY, items: { type: Type.STRING } },
            frustration_signals: { type: Type.ARRAY, items: { type: Type.STRING } },
            workaround_signals: { type: Type.ARRAY, items: { type: Type.STRING } },
            time_cost_signals: { type: Type.ARRAY, items: { type: Type.STRING } },
            financial_impact_signals: { type: Type.ARRAY, items: { type: Type.STRING } },
            unmet_needs: { type: Type.ARRAY, items: { type: Type.STRING } },
          },
          required: ['interview_id', 'problems_experienced', 'adoption_willingness'],
        },
      },
      segment_insights: {
        type: Type.ARRAY,
        items: {
          type: Type.OBJECT,
          properties: {
            segment: { type: Type.STRING },
            key_problems: { type: Type.ARRAY, items: { type: Type.STRING } },
            common_workarounds: { type: Type.ARRAY, items: { type: Type.STRING } },
            adoption_barriers: { type: Type.ARRAY, items: { type: Type.STRING } },
            summary: { type: Type.STRING },
          },
          required: ['segment', 'key_problems', 'summary'],
        },
      },
      contradictions: {
        type: Type.ARRAY,
        items: {
          type: Type.OBJECT,
          properties: {
            topic: { type: Type.STRING },
            description: { type: Type.STRING },
            side_a_source_ref_id: { type: Type.STRING },
            side_a_statement: { type: Type.STRING },
            side_b_source_ref_id: { type: Type.STRING },
            side_b_statement: { type: Type.STRING },
            implication: { type: Type.STRING },
          },
          required: [
            'topic',
            'description',
            'side_a_source_ref_id',
            'side_b_source_ref_id',
            'implication',
          ],
        },
      },
      sentiment_behavioral_summary: {
        type: Type.OBJECT,
        properties: {
          expressed_frustrations: { type: Type.ARRAY, items: { type: Type.STRING } },
          repeated_workarounds: { type: Type.ARRAY, items: { type: Type.STRING } },
          time_consuming_activities: { type: Type.ARRAY, items: { type: Type.STRING } },
          explicit_financial_impacts: { type: Type.ARRAY, items: { type: Type.STRING } },
          unmet_needs: { type: Type.ARRAY, items: { type: Type.STRING } },
          tool_limitations: { type: Type.ARRAY, items: { type: Type.STRING } },
          genuine_interest_signals: { type: Type.ARRAY, items: { type: Type.STRING } },
          methodology_caveats: { type: Type.ARRAY, items: { type: Type.STRING } },
        },
      },
      assumption_evaluations: {
        type: Type.ARRAY,
        items: {
          type: Type.OBJECT,
          properties: {
            assumption_id: { type: Type.STRING },
            supporting_interview_ids: { type: Type.ARRAY, items: { type: Type.STRING } },
            contradicting_interview_ids: { type: Type.ARRAY, items: { type: Type.STRING } },
            insufficient_interview_ids: { type: Type.ARRAY, items: { type: Type.STRING } },
            supporting_source_ref_ids: { type: Type.ARRAY, items: { type: Type.STRING } },
            contradictory_source_ref_ids: { type: Type.ARRAY, items: { type: Type.STRING } },
            hypothesis_threshold: { type: Type.STRING },
            threshold_met: { type: Type.BOOLEAN },
            recommended_status: {
              type: Type.STRING,
              description:
                'One of: Not tested, Testing, Supported by evidence, Challenged by evidence',
            },
            missing_information: { type: Type.ARRAY, items: { type: Type.STRING } },
            reasoning: { type: Type.STRING },
            limitations: { type: Type.ARRAY, items: { type: Type.STRING } },
          },
          required: [
            'assumption_id',
            'supporting_interview_ids',
            'contradicting_interview_ids',
            'insufficient_interview_ids',
            'threshold_met',
            'recommended_status',
            'reasoning',
          ],
        },
      },
      unanswered_questions: { type: Type.ARRAY, items: { type: Type.STRING } },
      recommended_next_steps: {
        type: Type.ARRAY,
        items: {
          type: Type.OBJECT,
          properties: {
            title: { type: Type.STRING },
            reason: { type: Type.STRING },
            target_segment: { type: Type.STRING },
            experiment_type: { type: Type.STRING },
            questions_to_ask: { type: Type.ARRAY, items: { type: Type.STRING } },
          },
          required: ['title', 'reason', 'target_segment', 'experiment_type', 'questions_to_ask'],
        },
      },
    },
    required: [
      'analysis_summary',
      'evidence_items',
      'recurring_pain_points',
      'participant_comparisons',
      'assumption_evaluations',
      'unanswered_questions',
      'recommended_next_steps',
    ],
  };
}

function formatPromptInput(params: {
  ideas: InputIdea[];
  eligibleInterviews: InputInterview[];
  sourceList: SourceRecord[];
  validations: InputValidationItem[];
}): string {
  const { ideas, eligibleInterviews, sourceList, validations } = params;

  const sourcesByInterview = new Map<string, SourceRecord[]>();
  for (const src of sourceList) {
    const arr = sourcesByInterview.get(src.interviewId) ?? [];
    arr.push(src);
    sourcesByInterview.set(src.interviewId, arr);
  }

  const ideasBlock = ideas
    .map(
      (idea) =>
        `Idea [${idea.id}]: ${idea.name} (${idea.industry || 'General'}) | Problem: ${
          idea.problemDescription || 'N/A'
        } | Target: ${idea.targetAudience || 'N/A'}`
    )
    .join('\n');

  const interviewsBlock = eligibleInterviews
    .map((s) => {
      const srcs = sourcesByInterview.get(s.id) ?? [];
      const srcLines = srcs
        .map(
          (src) =>
            `  - sourceRefId: "${src.sourceRefId}"\n    questionId: "${src.questionId}"\n    question: ${JSON.stringify(
              src.originalQuestion
            )}\n    exactResponse: ${JSON.stringify(src.exactResponse)}`
        )
        .join('\n');
      return `Interview ID: "${s.id}" | Idea ID: "${s.ideaId}" | Participant: "${
        s.participantLabel
      }" | Segment: "${s.participantSegment || 'Unspecified segment'}" | Date: "${
        s.scheduledDate || 'N/A'
      }"\nRecorded Source Passages:\n${srcLines}`;
    })
    .join('\n\n');

  const validationsBlock =
    validations.length > 0
      ? validations
          .map(
            (v) =>
              `- assumption_id: "${v.id}" | ideaId: "${v.ideaId}" | Current Status: "${v.status}"\n  Assumption: ${JSON.stringify(
                v.assumption
              )}\n  Hypothesis: ${JSON.stringify(v.hypothesis)}\n  Evidence Required: ${JSON.stringify(
                v.evidenceRequired || ''
              )}`
          )
          .join('\n')
      : 'No validation assumptions logged yet.';

  return `=== STARTUP IDEAS ===\n${ideasBlock}\n\n=== COMPLETED CUSTOMER INTERVIEWS (${eligibleInterviews.length}) ===\n${interviewsBlock}\n\n=== VALIDATION ASSUMPTIONS TO EVALUATE ===\n${validationsBlock}`;
}

async function runSinglePassGemini(
  ai: GoogleGenAI,
  promptBody: string
): Promise<RawGeminiInsightResult> {
  const response = await generateWithRetry(() =>
    ai.models.generateContent({
      model: GEMINI_MODEL_NAME,
      contents: `Analyze these real completed customer interviews and produce a strictly traceable, evidence-verified JSON insight report.
Every source_ref_id MUST come verbatim from the "sourceRefId" fields below. Never invent IDs or quotes.
For every pain point, cite exact supporting_source_ref_ids. Do not merge unrelated complaints.
For every assumption_id listed under VALIDATION ASSUMPTIONS TO EVALUATE, provide an assumption_evaluation.

${promptBody}`,
      config: {
        systemInstruction: INSIGHTS_SYSTEM_INSTRUCTION,
        responseMimeType: 'application/json',
        responseSchema: buildAnalysisSchema(),
      },
    })
  );

  return parseJsonSafe<RawGeminiInsightResult>(response.text, {});
}

async function runBatchedGemini(
  ai: GoogleGenAI,
  params: {
    ideas: InputIdea[];
    eligibleInterviews: InputInterview[];
    sourceList: SourceRecord[];
    validations: InputValidationItem[];
  }
): Promise<RawGeminiInsightResult> {
  const BATCH_SIZE = 5;
  const batches: InputInterview[][] = [];
  for (let i = 0; i < params.eligibleInterviews.length; i += BATCH_SIZE) {
    batches.push(params.eligibleInterviews.slice(i, i + BATCH_SIZE));
  }

  const batchResults: Array<{
    evidence_items: NonNullable<RawGeminiInsightResult['evidence_items']>;
    participant_comparisons: NonNullable<RawGeminiInsightResult['participant_comparisons']>;
    candidate_pain_points: Array<{ title: string; description: string; source_ref_ids: string[] }>;
  }> = [];

  for (const batch of batches) {
    const batchInterviewIds = new Set(batch.map((b) => b.id));
    const batchSources = params.sourceList.filter((s) => batchInterviewIds.has(s.interviewId));
    const batchPrompt = formatPromptInput({
      ideas: params.ideas,
      eligibleInterviews: batch,
      sourceList: batchSources,
      validations: [],
    });

    const resp = await generateWithRetry(() =>
      ai.models.generateContent({
        model: GEMINI_MODEL_NAME,
        contents: `Extract structured per-interview evidence items, participant comparison fields, and candidate pain points for this batch of ${batch.length} interviews. Every source_ref_id MUST come verbatim from the input.\n\n${batchPrompt}`,
        config: {
          systemInstruction: INSIGHTS_SYSTEM_INSTRUCTION,
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              evidence_items: buildAnalysisSchema().properties.evidence_items,
              participant_comparisons: buildAnalysisSchema().properties.participant_comparisons,
              candidate_pain_points: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    title: { type: Type.STRING },
                    description: { type: Type.STRING },
                    source_ref_ids: { type: Type.ARRAY, items: { type: Type.STRING } },
                  },
                  required: ['title', 'description', 'source_ref_ids'],
                },
              },
            },
            required: ['evidence_items', 'participant_comparisons', 'candidate_pain_points'],
          },
        },
      })
    );

    const parsed = parseJsonSafe<{
      evidence_items?: RawGeminiInsightResult['evidence_items'];
      participant_comparisons?: RawGeminiInsightResult['participant_comparisons'];
      candidate_pain_points?: Array<{
        title: string;
        description: string;
        source_ref_ids: string[];
      }>;
    }>(resp.text, {});

    batchResults.push({
      evidence_items: parsed.evidence_items ?? [],
      participant_comparisons: parsed.participant_comparisons ?? [],
      candidate_pain_points: parsed.candidate_pain_points ?? [],
    });
  }

  // Consolidation pass preserving all participant-level traceability
  const allEvidence = batchResults.flatMap((b) => b.evidence_items);
  const allParticipants = batchResults.flatMap((b) => b.participant_comparisons);
  const allCandidatePains = batchResults.flatMap((b) => b.candidate_pain_points);

  const sourceDigest = params.sourceList
    .map(
      (s) =>
        `${s.sourceRefId} | Interview ${s.interviewId} (${s.participantLabel}, ${
          s.participantSegment
        }): ${JSON.stringify(s.exactResponse.slice(0, 320))}`
    )
    .join('\n');

  const validationsBlock =
    params.validations.length > 0
      ? params.validations
          .map(
            (v) =>
              `- assumption_id: "${v.id}" | Assumption: ${JSON.stringify(
                v.assumption
              )} | Hypothesis: ${JSON.stringify(v.hypothesis)}`
          )
          .join('\n')
      : 'No validation assumptions logged yet.';

  const consolidateResp = await generateWithRetry(() =>
    ai.models.generateContent({
      model: GEMINI_MODEL_NAME,
      contents: `Consolidate these batch interview extractions across ${
        params.eligibleInterviews.length
      } total participants into unified recurring pain points, segment insights, contradictions, behavioral sentiment, assumption evaluations, unanswered questions, and recommended next experiments.
CRITICAL: Only cite sourceRefIds from the Source Registry below.

=== SOURCE REGISTRY ===
${sourceDigest}

=== CANDIDATE PAIN POINTS FROM BATCHES ===
${JSON.stringify(allCandidatePains)}

=== PARTICIPANT SUMMARIES FROM BATCHES ===
${JSON.stringify(allParticipants)}

=== VALIDATION ASSUMPTIONS ===
${validationsBlock}`,
      config: {
        systemInstruction: INSIGHTS_SYSTEM_INSTRUCTION,
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            analysis_summary: buildAnalysisSchema().properties.analysis_summary,
            recurring_pain_points: buildAnalysisSchema().properties.recurring_pain_points,
            segment_insights: buildAnalysisSchema().properties.segment_insights,
            contradictions: buildAnalysisSchema().properties.contradictions,
            sentiment_behavioral_summary:
              buildAnalysisSchema().properties.sentiment_behavioral_summary,
            assumption_evaluations: buildAnalysisSchema().properties.assumption_evaluations,
            unanswered_questions: buildAnalysisSchema().properties.unanswered_questions,
            recommended_next_steps: buildAnalysisSchema().properties.recommended_next_steps,
          },
          required: [
            'analysis_summary',
            'recurring_pain_points',
            'assumption_evaluations',
            'unanswered_questions',
            'recommended_next_steps',
          ],
        },
      },
    })
  );

  const consolidated = parseJsonSafe<RawGeminiInsightResult>(consolidateResp.text, {});
  return {
    ...consolidated,
    evidence_items: allEvidence,
    participant_comparisons: allParticipants,
  };
}

function verifyAndAssembleReport(params: {
  raw: RawGeminiInsightResult;
  context: ReturnType<typeof computeDatasetAndSources>;
  questions: InputQuestion[];
  filters: InsightsFilters;
  generatedAt: string;
}): InterviewInsightsPayload {
  const { raw, context, questions, filters, generatedAt } = params;
  const { sourceMap, eligibleInterviews, scopedValidations, dataset } = context;

  let droppedUnverifiedReferencesCount = 0;

  // 1. Verify all evidence items strictly against sourceMap
  const evidenceById = new Map<string, VerifiedEvidenceItem>();
  const evidenceBySourceRef = new Map<string, VerifiedEvidenceItem>();
  const validSourceToEvidenceIds = new Map<string, string[]>();

  const rawEvidenceList = Array.isArray(raw.evidence_items) ? raw.evidence_items : [];
  let evCounter = 0;

  for (const item of rawEvidenceList) {
    const refId = (item.source_ref_id ?? '').trim();
    const source = sourceMap.get(refId);
    if (!source) {
      droppedUnverifiedReferencesCount += 1;
      continue;
    }

    evCounter += 1;
    const evidenceId = `ev-${evCounter}-${source.interviewId}`;
    const rawCls = (item.classification ?? '').trim() as EvidenceClassification;
    const classification: EvidenceClassification = VALID_CLASSIFICATIONS.has(rawCls)
      ? rawCls
      : 'Neutral observation';

    const verified: VerifiedEvidenceItem = {
      evidenceId,
      sourceRefId: source.sourceRefId,
      ideaId: source.ideaId,
      interviewId: source.interviewId,
      participantId: source.participantId,
      participantLabel: source.participantLabel,
      participantSegment: source.participantSegment,
      questionId: source.questionId,
      originalQuestion: source.originalQuestion,
      exactResponse: source.exactResponse,
      supportingQuotation: verifyVerbatimQuote(item.supporting_quotation, source.exactResponse),
      associatedPainPointIds: Array.isArray(item.pain_point_refs)
        ? item.pain_point_refs.map((s) => String(s)).slice(0, 10)
        : [],
      associatedAssumptionIds: Array.isArray(item.assumption_refs)
        ? item.assumption_refs.map((s) => String(s)).slice(0, 10)
        : [],
      classification,
      sentimentOrSignal: (item.sentiment_or_signal ?? 'Neutral').trim().slice(0, 80),
      isExpressedEmotion: Boolean(item.is_expressed_emotion),
      analysisTimestamp: generatedAt,
    };

    evidenceById.set(evidenceId, verified);
    if (!evidenceBySourceRef.has(source.sourceRefId)) {
      evidenceBySourceRef.set(source.sourceRefId, verified);
    }
    const existingList = validSourceToEvidenceIds.get(source.sourceRefId) ?? [];
    existingList.push(evidenceId);
    validSourceToEvidenceIds.set(source.sourceRefId, existingList);
  }

  // Helper to resolve a sourceRefId (or already-created evidenceId) to verified EvidenceItem
  const ensureEvidenceForRef = (refOrId: string): VerifiedEvidenceItem | null => {
    const clean = (refOrId ?? '').trim();
    if (!clean) return null;
    if (evidenceById.has(clean)) return evidenceById.get(clean)!;
    if (evidenceBySourceRef.has(clean)) return evidenceBySourceRef.get(clean)!;
    const src = sourceMap.get(clean);
    if (!src) {
      droppedUnverifiedReferencesCount += 1;
      return null;
    }
    evCounter += 1;
    const evidenceId = `ev-${evCounter}-${src.interviewId}`;
    const created: VerifiedEvidenceItem = {
      evidenceId,
      sourceRefId: src.sourceRefId,
      ideaId: src.ideaId,
      interviewId: src.interviewId,
      participantId: src.participantId,
      participantLabel: src.participantLabel,
      participantSegment: src.participantSegment,
      questionId: src.questionId,
      originalQuestion: src.originalQuestion,
      exactResponse: src.exactResponse,
      supportingQuotation:
        src.exactResponse.length > 260 ? `${src.exactResponse.slice(0, 257)}...` : src.exactResponse,
      associatedPainPointIds: [],
      associatedAssumptionIds: [],
      classification: 'Supporting evidence',
      sentimentOrSignal: 'Observed Signal',
      isExpressedEmotion: false,
      analysisTimestamp: generatedAt,
    };
    evidenceById.set(evidenceId, created);
    evidenceBySourceRef.set(src.sourceRefId, created);
    return created;
  };

  // Guarantee every source passage has at least a traceable entry if referenced or ensure full explorer coverage
  for (const src of sourceMap.values()) {
    if (!evidenceBySourceRef.has(src.sourceRefId)) {
      evCounter += 1;
      const evidenceId = `ev-${evCounter}-${src.interviewId}`;
      const fallbackItem: VerifiedEvidenceItem = {
        evidenceId,
        sourceRefId: src.sourceRefId,
        ideaId: src.ideaId,
        interviewId: src.interviewId,
        participantId: src.participantId,
        participantLabel: src.participantLabel,
        participantSegment: src.participantSegment,
        questionId: src.questionId,
        originalQuestion: src.originalQuestion,
        exactResponse: src.exactResponse,
        supportingQuotation:
          src.exactResponse.length > 260
            ? `${src.exactResponse.slice(0, 257)}...`
            : src.exactResponse,
        associatedPainPointIds: [],
        associatedAssumptionIds: [],
        classification: 'Neutral observation',
        sentimentOrSignal: 'Logged Response',
        isExpressedEmotion: false,
        analysisTimestamp: generatedAt,
      };
      evidenceById.set(evidenceId, fallbackItem);
      evidenceBySourceRef.set(src.sourceRefId, fallbackItem);
    }
  }

  // 2. Verify Recurring Pain Points and compute deterministic counts
  const rawPains = Array.isArray(raw.recurring_pain_points) ? raw.recurring_pain_points : [];
  const verifiedPainPoints: VerifiedPainPoint[] = [];

  for (let idx = 0; idx < rawPains.length; idx += 1) {
    const p = rawPains[idx];
    const painId = (p.pain_point_id ?? `pp-${idx + 1}`).trim() || `pp-${idx + 1}`;
    const supportingEvs: VerifiedEvidenceItem[] = [];
    const seenSuppEv = new Set<string>();

    for (const ref of p.supporting_source_ref_ids ?? []) {
      const ev = ensureEvidenceForRef(ref);
      if (ev && !seenSuppEv.has(ev.evidenceId)) {
        seenSuppEv.add(ev.evidenceId);
        if (!ev.associatedPainPointIds.includes(painId)) {
          ev.associatedPainPointIds.push(painId);
        }
        supportingEvs.push(ev);
      }
    }

    const contradictoryEvs: VerifiedEvidenceItem[] = [];
    const seenContraEv = new Set<string>();
    for (const ref of p.contradictory_source_ref_ids ?? []) {
      const ev = ensureEvidenceForRef(ref);
      if (ev && !seenContraEv.has(ev.evidenceId)) {
        seenContraEv.add(ev.evidenceId);
        if (!ev.associatedPainPointIds.includes(painId)) {
          ev.associatedPainPointIds.push(painId);
        }
        contradictoryEvs.push(ev);
      }
    }

    // Never include ungrounded pain points with 0 verified supporting quotes
    if (supportingEvs.length === 0) {
      continue;
    }

    const participantIds = Array.from(new Set(supportingEvs.map((e) => e.participantId)));
    const interviewIds = Array.from(new Set(supportingEvs.map((e) => e.interviewId)));
    const questionIds = Array.from(new Set(supportingEvs.map((e) => e.questionId)));
    const affectedSegments = Array.from(new Set(supportingEvs.map((e) => e.participantSegment)));
    const participantCount = participantIds.length;
    const totalParticipants = Math.max(1, dataset.uniqueParticipantsAnalyzed);
    const percentage = Math.min(100, Math.round((participantCount / totalParticipants) * 100));

    let confidence: 'low' | 'medium' | 'high' =
      p.confidence === 'high' || p.confidence === 'medium' || p.confidence === 'low'
        ? p.confidence
        : 'low';
    if (participantCount <= 1) {
      confidence = 'low';
    } else if (participantCount < 3 && confidence === 'high') {
      confidence = 'medium';
    }

    const limitations = Array.isArray(p.limitations) ? p.limitations.map(String) : [];
    if (participantCount <= 1 && limitations.length === 0) {
      limitations.push('Mentioned by only 1 participant so far; not yet a recurring pattern.');
    }

    verifiedPainPoints.push({
      painPointId: painId,
      title: (p.title ?? 'Identified Customer Friction').trim(),
      description: (p.description ?? '').trim(),
      participantCount,
      relevantParticipantsTotal: dataset.uniqueParticipantsAnalyzed,
      percentage,
      affectedSegments,
      participantIds,
      interviewIds,
      questionIds,
      supportingEvidenceIds: supportingEvs.map((e) => e.evidenceId),
      contradictoryEvidenceIds: contradictoryEvs.map((e) => e.evidenceId),
      aiInterpretation: (p.ai_interpretation ?? '').trim(),
      confidence,
      limitations,
    });
  }

  // Sort recurring pain points by participant count descending
  verifiedPainPoints.sort((a, b) => b.participantCount - a.participantCount);

  // 3. Verify Participant Comparisons 1-to-1 with eligibleInterviews
  const rawParticipantsMap = new Map<
    string,
    NonNullable<RawGeminiInsightResult['participant_comparisons']>[number]
  >();
  for (const row of raw.participant_comparisons ?? []) {
    if (row.interview_id) {
      rawParticipantsMap.set(row.interview_id.trim(), row);
    }
  }

  const allEvidenceList = Array.from(evidenceById.values());

  const participantComparisons: VerifiedParticipantRow[] = eligibleInterviews.map((session) => {
    const aiRow = rawParticipantsMap.get(session.id);
    const ideaQuestions = questions.filter((q) => q.ideaId === session.ideaId);
    const answeredCount = Object.values(session.responses ?? {}).filter(
      (r) => typeof r === 'string' && r.trim().length > 0
    ).length;
    const sessionEvIds = allEvidenceList
      .filter((e) => e.interviewId === session.id)
      .map((e) => e.evidenceId);

    return {
      interviewId: session.id,
      participantId: session.id,
      participantLabel: session.participantLabel,
      participantRole: aiRow?.participant_role?.trim() || session.participantLabel,
      customerSegment: (session.participantSegment ?? '').trim() || 'Unspecified segment',
      scheduledDate: session.scheduledDate || 'Not recorded',
      questionsAnswered: answeredCount,
      totalQuestions: ideaQuestions.length,
      problemsExperienced: Array.isArray(aiRow?.problems_experienced)
        ? aiRow.problems_experienced.map(String)
        : [],
      problemFrequency: aiRow?.problem_frequency?.trim() || 'Not explicitly quantified',
      existingToolsUsed: Array.isArray(aiRow?.existing_tools_used)
        ? aiRow.existing_tools_used.map(String)
        : [],
      currentWorkarounds: Array.isArray(aiRow?.current_workarounds)
        ? aiRow.current_workarounds.map(String)
        : [],
      dissatisfactionPoints: Array.isArray(aiRow?.dissatisfaction_points)
        ? aiRow.dissatisfaction_points.map(String)
        : [],
      featureRequests: Array.isArray(aiRow?.feature_requests)
        ? aiRow.feature_requests.map(String)
        : [],
      adoptionWillingness:
        aiRow?.adoption_willingness?.trim() || 'Insufficient evidence on adoption willingness',
      contradictoryFeedback: Array.isArray(aiRow?.contradictory_feedback)
        ? aiRow.contradictory_feedback.map(String)
        : [],
      behavioralSignals: {
        frustration: Array.isArray(aiRow?.frustration_signals)
          ? aiRow.frustration_signals.map(String)
          : [],
        workarounds: Array.isArray(aiRow?.workaround_signals)
          ? aiRow.workaround_signals.map(String)
          : [],
        timeCost: Array.isArray(aiRow?.time_cost_signals)
          ? aiRow.time_cost_signals.map(String)
          : [],
        financialImpact: Array.isArray(aiRow?.financial_impact_signals)
          ? aiRow.financial_impact_signals.map(String)
          : [],
        unmetNeeds: Array.isArray(aiRow?.unmet_needs) ? aiRow.unmet_needs.map(String) : [],
      },
      evidenceIds: sessionEvIds,
    };
  });

  // 4. Segment Insights (verified against actual segments present)
  const rawSegMap = new Map<
    string,
    NonNullable<RawGeminiInsightResult['segment_insights']>[number]
  >();
  for (const s of raw.segment_insights ?? []) {
    if (s.segment) rawSegMap.set(s.segment.trim().toLowerCase(), s);
  }

  const segmentInsights: VerifiedSegmentInsight[] = dataset.segmentsRepresented.map((segment) => {
    const members = participantComparisons.filter((p) => p.customerSegment === segment);
    const aiSeg = rawSegMap.get(segment.toLowerCase());
    return {
      segment,
      participantCount: members.length,
      interviewIds: members.map((m) => m.interviewId),
      keyProblems:
        aiSeg?.key_problems && aiSeg.key_problems.length > 0
          ? aiSeg.key_problems.map(String)
          : Array.from(new Set(members.flatMap((m) => m.problemsExperienced))).slice(0, 5),
      commonWorkarounds:
        aiSeg?.common_workarounds && aiSeg.common_workarounds.length > 0
          ? aiSeg.common_workarounds.map(String)
          : Array.from(new Set(members.flatMap((m) => m.currentWorkarounds))).slice(0, 5),
      adoptionBarriers: Array.isArray(aiSeg?.adoption_barriers)
        ? aiSeg.adoption_barriers.map(String)
        : [],
      summary:
        aiSeg?.summary?.trim() ||
        `${members.length} participant${members.length === 1 ? '' : 's'} interviewed in ${segment}.`,
      evidenceIds: members.flatMap((m) => m.evidenceIds),
    };
  });

  // 5. Problem Breakdown: Shared vs Unique vs Segment-Specific
  const sharedProblems = verifiedPainPoints
    .filter((p) => p.participantCount >= 2)
    .map((p) => ({
      title: p.title,
      participantIds: p.participantIds,
      evidenceIds: p.supportingEvidenceIds,
    }));

  const uniqueProblems = verifiedPainPoints
    .filter((p) => p.participantCount === 1)
    .map((p) => ({
      title: p.title,
      participantId: p.participantIds[0],
      evidenceId: p.supportingEvidenceIds[0],
    }));

  const segmentSpecificProblems = verifiedPainPoints
    .filter((p) => p.affectedSegments.length === 1 && dataset.segmentsRepresented.length > 1)
    .map((p) => ({
      segment: p.affectedSegments[0],
      title: p.title,
      participantIds: p.participantIds,
      evidenceIds: p.supportingEvidenceIds,
    }));

  // 6. Verify Contradictions strictly against two distinct verified sources
  const verifiedContradictions: VerifiedContradiction[] = [];
  for (let i = 0; i < (raw.contradictions ?? []).length; i += 1) {
    const c = raw.contradictions![i];
    const evA = ensureEvidenceForRef(c.side_a_source_ref_id ?? '');
    const evB = ensureEvidenceForRef(c.side_b_source_ref_id ?? '');
    if (!evA || !evB || evA.interviewId === evB.interviewId) {
      continue;
    }
    verifiedContradictions.push({
      id: `contra-${i + 1}`,
      topic: (c.topic ?? 'Divergent Feedback').trim(),
      description: (c.description ?? '').trim(),
      sideA: {
        participantLabel: evA.participantLabel,
        interviewId: evA.interviewId,
        evidenceId: evA.evidenceId,
        statement: verifyVerbatimQuote(c.side_a_statement, evA.exactResponse),
      },
      sideB: {
        participantLabel: evB.participantLabel,
        interviewId: evB.interviewId,
        evidenceId: evB.evidenceId,
        statement: verifyVerbatimQuote(c.side_b_statement, evB.exactResponse),
      },
      implication: (c.implication ?? '').trim(),
    });
  }

  // 7. Verify Assumption Evaluations against real ValidationItems
  const rawEvalMap = new Map<
    string,
    NonNullable<RawGeminiInsightResult['assumption_evaluations']>[number]
  >();
  for (const ev of raw.assumption_evaluations ?? []) {
    if (ev.assumption_id) rawEvalMap.set(ev.assumption_id.trim(), ev);
  }

  const validInterviewIdSet = new Set(eligibleInterviews.map((i) => i.id));

  const assumptionEvaluations: VerifiedAssumptionEvaluation[] = scopedValidations.map((valItem) => {
    const aiEval = rawEvalMap.get(valItem.id);

    const supportingEvs: VerifiedEvidenceItem[] = [];
    const seenS = new Set<string>();
    for (const ref of aiEval?.supporting_source_ref_ids ?? []) {
      const ev = ensureEvidenceForRef(ref);
      if (ev && !seenS.has(ev.evidenceId)) {
        seenS.add(ev.evidenceId);
        if (!ev.associatedAssumptionIds.includes(valItem.id)) {
          ev.associatedAssumptionIds.push(valItem.id);
        }
        supportingEvs.push(ev);
      }
    }

    const contradictoryEvs: VerifiedEvidenceItem[] = [];
    const seenC = new Set<string>();
    for (const ref of aiEval?.contradictory_source_ref_ids ?? []) {
      const ev = ensureEvidenceForRef(ref);
      if (ev && !seenC.has(ev.evidenceId)) {
        seenC.add(ev.evidenceId);
        if (!ev.associatedAssumptionIds.includes(valItem.id)) {
          ev.associatedAssumptionIds.push(valItem.id);
        }
        contradictoryEvs.push(ev);
      }
    }

    const supportingParticipants = Array.from(
      new Set([
        ...supportingEvs.map((e) => e.interviewId),
        ...(aiEval?.supporting_interview_ids ?? []).filter((id) => validInterviewIdSet.has(id)),
      ])
    );
    const contradictingParticipants = Array.from(
      new Set([
        ...contradictoryEvs.map((e) => e.interviewId),
        ...(aiEval?.contradicting_interview_ids ?? []).filter(
          (id) => validInterviewIdSet.has(id) && !supportingParticipants.includes(id)
        ),
      ])
    );
    const insufficientEvidenceParticipants = eligibleInterviews
      .map((i) => i.id)
      .filter(
        (id) => !supportingParticipants.includes(id) && !contradictingParticipants.includes(id)
      );

    const relevantCount = supportingParticipants.length + contradictingParticipants.length;
    const supportPercentage =
      relevantCount > 0 ? Math.round((supportingParticipants.length / relevantCount) * 100) : 0;

    let recommendedStatus: ValidationStatus = VALID_STATUSES.has(
      aiEval?.recommended_status as ValidationStatus
    )
      ? (aiEval!.recommended_status as ValidationStatus)
      : valItem.status === 'Not tested'
        ? 'Not tested'
        : 'Testing';

    const limitations = Array.isArray(aiEval?.limitations)
      ? aiEval.limitations.map(String)
      : [];

    // Enforce Rule J: Never recommend Supported/Challenged when evidence is insufficient
    if (supportingEvs.length === 0 && contradictoryEvs.length === 0) {
      recommendedStatus = valItem.status === 'Testing' ? 'Testing' : 'Not tested';
      limitations.push(
        'No direct interview responses supported or contradicted this assumption yet.'
      );
    } else if (
      relevantCount < 2 &&
      (recommendedStatus === 'Supported by evidence' ||
        recommendedStatus === 'Challenged by evidence')
    ) {
      recommendedStatus = 'Testing';
      limitations.push(
        `Only ${relevantCount} relevant participant response found; keep status in Testing until additional interviews confirm the pattern.`
      );
    }

    const combinedEvidenceIds = Array.from(
      new Set([
        ...supportingEvs.map((e) => e.evidenceId),
        ...contradictoryEvs.map((e) => e.evidenceId),
      ])
    );

    return {
      assumptionId: valItem.id,
      originalAssumption: valItem.assumption,
      originalHypothesis: valItem.hypothesis,
      relevantParticipantsCount: relevantCount,
      supportingParticipants,
      contradictingParticipants,
      insufficientEvidenceParticipants,
      supportPercentage,
      hypothesisThreshold: aiEval?.hypothesis_threshold?.trim() || valItem.hypothesis,
      thresholdMet: Boolean(aiEval?.threshold_met) && relevantCount >= 2,
      recommendedStatus,
      evidenceIds: combinedEvidenceIds,
      supportingEvidenceIds: supportingEvs.map((e) => e.evidenceId),
      contradictoryEvidenceIds: contradictoryEvs.map((e) => e.evidenceId),
      missingInformation: Array.isArray(aiEval?.missing_information)
        ? aiEval.missing_information.map(String)
        : [],
      reasoning:
        aiEval?.reasoning?.trim() ||
        'Insufficient interview responses directly addressing this hypothesis.',
      limitations: Array.from(new Set(limitations)),
    };
  });

  // 8. Sentiment & Behavioral Summary
  const sb = raw.sentiment_behavioral_summary ?? {};
  const sentimentBehavioralSummary = {
    expressedFrustrations: Array.isArray(sb.expressed_frustrations)
      ? sb.expressed_frustrations.map(String)
      : [],
    repeatedWorkarounds: Array.isArray(sb.repeated_workarounds)
      ? sb.repeated_workarounds.map(String)
      : [],
    timeConsumingActivities: Array.isArray(sb.time_consuming_activities)
      ? sb.time_consuming_activities.map(String)
      : [],
    explicitFinancialImpacts: Array.isArray(sb.explicit_financial_impacts)
      ? sb.explicit_financial_impacts.map(String)
      : [],
    unmetNeeds: Array.isArray(sb.unmet_needs) ? sb.unmet_needs.map(String) : [],
    toolLimitations: Array.isArray(sb.tool_limitations) ? sb.tool_limitations.map(String) : [],
    genuineInterestSignals: Array.isArray(sb.genuine_interest_signals)
      ? sb.genuine_interest_signals.map(String)
      : [],
    methodologyCaveats: Array.isArray(sb.methodology_caveats)
      ? sb.methodology_caveats.map(String)
      : [
          'Polite agreement is excluded from willingness-to-pay signals unless backed by explicit spend or behavioral action.',
        ],
  };

  const finalEvidenceItems = Array.from(evidenceById.values());

  return {
    id: `ins-${crypto.randomUUID().slice(0, 8)}`,
    ideaId: context.targetIdeaId,
    ideaName: context.ideaName,
    scopeLabel: context.scopeLabel,
    selectedInterviewIds: eligibleInterviews.map((i) => i.id),
    filtersApplied: {
      ideaId: filters.ideaId || 'all',
      segment: filters.segment || 'all',
      dateFrom: filters.dateFrom || '',
      dateTo: filters.dateTo || '',
    },
    generatedAt,
    dataset,
    analysisSummary:
      raw.analysis_summary?.trim() ||
      `Analyzed ${eligibleInterviews.length} completed interview(s) across ${dataset.segmentsRepresented.length} segment(s).`,
    methodologyNote:
      'Analysis strictly covers Completed interviews with recorded responses. Every finding links to verified verbatim excerpts from stored interview records. AI interpretations are separated from direct customer statements and never alter Validation Tracker statuses without explicit human confirmation.',
    evidenceItems: finalEvidenceItems,
    recurringPainPoints: verifiedPainPoints,
    participantComparisons,
    segmentInsights,
    problemBreakdown: {
      shared: sharedProblems,
      unique: uniqueProblems,
      segmentSpecific: segmentSpecificProblems,
    },
    contradictions: verifiedContradictions,
    sentimentBehavioralSummary,
    assumptionEvaluations,
    unansweredQuestions: Array.isArray(raw.unanswered_questions)
      ? raw.unanswered_questions.map(String)
      : [],
    recommendedNextSteps: Array.isArray(raw.recommended_next_steps)
      ? raw.recommended_next_steps.map((s) => ({
          title: String(s.title ?? 'Follow-up Discovery Sprint'),
          reason: String(s.reason ?? ''),
          targetSegment: String(s.target_segment ?? 'Target segment'),
          experimentType: String(s.experiment_type ?? 'Customer Interviews'),
          questionsToAsk: Array.isArray(s.questions_to_ask)
            ? s.questions_to_ask.map(String)
            : [],
        }))
      : [],
    verificationReport: {
      verifiedEvidenceCount: finalEvidenceItems.length,
      droppedUnverifiedReferencesCount,
      duplicateSubmissionsRemoved: context.duplicateSubmissionsRemoved,
    },
  };
}

export async function analyzeCustomerInterviews(
  ai: GoogleGenAI | null,
  req: AnalyzeInterviewsRequest,
  userKey: string
): Promise<InterviewInsightsPayload> {
  const generatedAt = new Date().toISOString();
  const context = computeDatasetAndSources(req);

  // Zero eligible completed interviews: return deterministic empty-dataset report without failing or fabricating
  if (context.eligibleInterviews.length === 0 || context.sourceMap.size === 0) {
    const emptyAssumptionEvals: VerifiedAssumptionEvaluation[] = context.scopedValidations.map(
      (v) => ({
        assumptionId: v.id,
        originalAssumption: v.assumption,
        originalHypothesis: v.hypothesis,
        relevantParticipantsCount: 0,
        supportingParticipants: [],
        contradictingParticipants: [],
        insufficientEvidenceParticipants: [],
        supportPercentage: 0,
        hypothesisThreshold: v.hypothesis,
        thresholdMet: false,
        recommendedStatus: v.status === 'Testing' ? 'Testing' : 'Not tested',
        evidenceIds: [],
        supportingEvidenceIds: [],
        contradictoryEvidenceIds: [],
        missingInformation: [
          'At least 3–5 completed customer interviews with recorded responses addressing this hypothesis.',
        ],
        reasoning:
          'No completed interviews with recorded responses match the current scope. Planned interviews are excluded until completed.',
        limitations: ['Dataset contains 0 eligible completed interviews.'],
      })
    );

    return {
      id: `ins-${crypto.randomUUID().slice(0, 8)}`,
      ideaId: context.targetIdeaId,
      ideaName: context.ideaName,
      scopeLabel: context.scopeLabel,
      selectedInterviewIds: [],
      filtersApplied: {
        ideaId: req.filters.ideaId || 'all',
        segment: req.filters.segment || 'all',
        dateFrom: req.filters.dateFrom || '',
        dateTo: req.filters.dateTo || '',
      },
      generatedAt,
      dataset: context.dataset,
      analysisSummary:
        'No completed customer interviews with recorded responses were found for the selected filters. Planned interviews are never analyzed as completed evidence.',
      methodologyNote:
        'Only Completed interviews with non-empty notes or question responses are eligible for analysis.',
      evidenceItems: [],
      recurringPainPoints: [],
      participantComparisons: [],
      segmentInsights: [],
      problemBreakdown: { shared: [], unique: [], segmentSpecific: [] },
      contradictions: [],
      sentimentBehavioralSummary: {
        expressedFrustrations: [],
        repeatedWorkarounds: [],
        timeConsumingActivities: [],
        explicitFinancialImpacts: [],
        unmetNeeds: [],
        toolLimitations: [],
        genuineInterestSignals: [],
        methodologyCaveats: ['No eligible completed interviews recorded yet.'],
      },
      assumptionEvaluations: emptyAssumptionEvals,
      unansweredQuestions: [
        'Complete your planned interviews and record participant responses to unlock pattern detection.',
      ],
      recommendedNextSteps: [
        {
          title: 'Conduct Initial Customer Discovery Interviews',
          reason: 'Zero completed interviews with recorded responses exist in the selected scope.',
          targetSegment: 'Primary target customer segment',
          experimentType: 'Customer Discovery',
          questionsToAsk: [
            'Walk me through the last time you encountered this problem.',
            'What tools or workarounds did you use, and what broke down?',
          ],
        },
      ],
      verificationReport: {
        verifiedEvidenceCount: 0,
        droppedUnverifiedReferencesCount: 0,
        duplicateSubmissionsRemoved: context.duplicateSubmissionsRemoved,
      },
    };
  }

  if (!ai) {
    throw new Error(
      'Gemini AI is not configured yet. Add GEMINI_API_KEY in Settings > Secrets to run AI Interview Insights.'
    );
  }

  // Deduplicate simultaneous identical analysis runs
  const requestDigest = crypto
    .createHash('sha256')
    .update(
      JSON.stringify({
        userKey,
        filters: req.filters,
        interviews: context.eligibleInterviews.map((i) => [
          i.id,
          i.updatedAt ?? '',
          i.notes,
          i.responses,
        ]),
        validations: context.scopedValidations.map((v) => [v.id, v.assumption, v.hypothesis]),
      })
    )
    .digest('hex');

  const existingPromise = inFlightAnalyses.get(requestDigest);
  if (existingPromise) {
    return existingPromise;
  }

  const runPromise = (async () => {
    const sourceList = Array.from(context.sourceMap.values());
    const promptBody = formatPromptInput({
      ideas: req.ideas,
      eligibleInterviews: context.eligibleInterviews,
      sourceList,
      validations: context.scopedValidations,
    });

    const useBatched = context.eligibleInterviews.length > 6 || promptBody.length > 18000;
    console.info(
      `[InterviewInsights] Starting ${useBatched ? 'batched' : 'unified'} Gemini analysis for ${
        context.eligibleInterviews.length
      } interview(s), ${sourceList.length} source passage(s), ${
        context.scopedValidations.length
      } assumption(s).`
    );

    const raw = useBatched
      ? await runBatchedGemini(ai, {
          ideas: req.ideas,
          eligibleInterviews: context.eligibleInterviews,
          sourceList,
          validations: context.scopedValidations,
        })
      : await runSinglePassGemini(ai, promptBody);

    const verifiedReport = verifyAndAssembleReport({
      raw,
      context,
      questions: req.questions,
      filters: req.filters,
      generatedAt,
    });

    console.info(
      `[InterviewInsights] Completed ${verifiedReport.id}: verified=${verifiedReport.verificationReport.verifiedEvidenceCount}, droppedUnverified=${verifiedReport.verificationReport.droppedUnverifiedReferencesCount}, deduped=${verifiedReport.verificationReport.duplicateSubmissionsRemoved}`
    );

    return verifiedReport;
  })();

  inFlightAnalyses.set(requestDigest, runPromise);
  try {
    return await runPromise;
  } finally {
    inFlightAnalyses.delete(requestDigest);
  }
}
