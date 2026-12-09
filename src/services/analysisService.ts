import type {
  CompetitorEntry,
  FinalReportDetailedSections,
  IdeaAnalysis,
  InterviewInsightsReport,
  InterviewQuestion,
  InterviewSession,
  InterviewTheme,
  ProblemCanvas,
  StartupIdea,
  TargetCustomerProfile,
  ValidationItem,
  ValidationReportSnapshot,
} from '../types/validator';
import { INTERVIEW_THEMES } from '../types/validator';
import { createId } from './storageService';

/**
 * DEMO ANALYSIS ENGINE
 * Generates structured, non-fabricated hypotheses directly from the selected idea's inputs.
 * Designed so a live Gemini API service can swap in cleanly without UI rewrites.
 */
export const DEMO_LOADING_QUIPS = [
  'Consulting the imaginary board of startup investors...',
  'Checking if your idea can survive Monday morning...',
  'Finding out whether customers actually need this...',
  'Asking your future co-founder for feedback...',
  "Making sure 'my friends said Nice bro' isn't the only evidence...",
  'Translating 2 AM whiteboard energy into testable hypotheses...',
] as const;

export interface AiHealthStatus {
  ok: boolean;
  aiConfigured: boolean;
  firebaseConfigured: boolean;
}

export async function fetchAiHealth(): Promise<AiHealthStatus> {
  try {
    const res = await fetch('/api/health');
    if (!res.ok) {
      return { ok: false, aiConfigured: false, firebaseConfigured: false };
    }
    return (await res.json()) as AiHealthStatus;
  } catch {
    return { ok: false, aiConfigured: false, firebaseConfigured: false };
  }
}

function sanitizeClientAiError(status: number, rawError?: string): string {
  const msg = (rawError ?? '').trim();
  const lower = msg.toLowerCase();

  if (
    status === 503 ||
    status === 502 ||
    status === 504 ||
    lower.includes('unavailable') ||
    lower.includes('high demand') ||
    lower.includes('temporarily busy') ||
    lower.includes('overloaded') ||
    /\b503\b/.test(lower)
  ) {
    return 'AI service is temporarily busy. Please try again shortly.';
  }

  if (status === 429 || lower.includes('rate limit') || lower.includes('resource_exhausted')) {
    return 'AI rate limit reached. Please wait a moment and try again.';
  }

  if (!msg || msg.startsWith('{') || msg.startsWith('<')) {
    return 'Unable to complete the AI request right now. Please try again shortly.';
  }

  return msg;
}

async function postAiEndpoint<T>(
  path: string,
  body: Record<string, unknown>,
  authHeaders: Record<string, string> = {}
): Promise<T> {
  let res: Response;
  try {
    res = await fetch(path, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...authHeaders,
      },
      body: JSON.stringify(body),
    });
  } catch {
    throw new Error('AI service is temporarily busy. Please try again shortly.');
  }

  const rawText = await res.text().catch(() => '');
  let json: { data?: T; error?: string } = {};
  if (rawText) {
    try {
      json = JSON.parse(rawText) as { data?: T; error?: string };
    } catch {
      // Non-JSON upstream error (e.g., proxy 503 HTML)
    }
  }

  if (!res.ok) {
    throw new Error(sanitizeClientAiError(res.status, json.error || rawText));
  }
  if (!json.data) {
    throw new Error('AI backend returned an empty response.');
  }
  return json.data;
}

export async function runDemoAnalysis(
  idea: StartupIdea,
  onProgress?: (percent: number, stageLabel: string) => void
): Promise<IdeaAnalysis> {
  const steps: Array<[number, string, number]> = [
    [18, DEMO_LOADING_QUIPS[0], 550],
    [40, DEMO_LOADING_QUIPS[1], 550],
    [65, DEMO_LOADING_QUIPS[2], 550],
    [88, DEMO_LOADING_QUIPS[3], 550],
  ];

  for (const [pct, label, delay] of steps) {
    onProgress?.(pct, label);
    await new Promise((resolve) => setTimeout(resolve, delay));
  }

  const altText = idea.currentAlternatives?.trim() || 'manual workarounds and spreadsheets';
  const marketText = idea.geographicMarket?.trim() || 'initial local pilot market';
  const whyText = idea.whyImportant?.trim() || 'cost and time friction';

  onProgress?.(100, 'Hypotheses ready for review.');

  return {
    id: createId('analysis'),
    ideaId: idea.id,
    engine: 'demo',
    generatedAt: new Date().toISOString(),
    problemClarity: `Based on your submission for "${idea.name}", the core friction revolves around: "${idea.problemDescription.slice(0, 180)}${idea.problemDescription.length > 180 ? '...' : ''}". To sharpen clarity before building, isolate the exact trigger event that makes this urgent for ${idea.targetAudience} in ${marketText}.`,
    targetCustomerAnalysis: `Target segment defined: ${idea.targetAudience}. Operating within ${marketText}, you will want to narrow to an accessible first cohort (e.g., 10–20 reachable individuals) rather than a broad demographic so you can run direct interviews quickly.`,
    customerPainPoints: [
      `Primary friction: ${whyText}`,
      `Dissatisfaction or gaps in current workarounds (${altText}).`,
      'Uncertainty, wasted coordination time, or avoidable cost during repeated workflows.',
    ],
    existingAlternativesAnalysis: `You noted users currently rely on ${altText}. Every alternative shows users already spend effort coping with this issue—your first validation goal is understanding where those alternatives break down badly enough to justify switching.`,
    proposedSolutionAssessment: `"${idea.proposedSolution.slice(0, 170)}${idea.proposedSolution.length > 170 ? '...' : ''}" is an initial solution hypothesis. Before building full software, verify whether a manual concierge workflow or clickable prototype can deliver the core outcome in ${idea.industry}.`,
    keyAssumptions: [
      `${idea.targetAudience} experience this problem frequently enough to actively seek a better solution.`,
      `Existing alternatives (${altText}) leave an unmet gap worth the effort of adopting a new tool.`,
      `Users in ${marketText} will trust and adopt "${idea.name}" without prohibitive onboarding friction.`,
      'The cost to acquire and serve early users aligns with what they are willing to pay or commit.',
    ],
    potentialRisks: [
      'Confirmation bias during early conversations if interviews pitch the solution instead of probing past behaviour.',
      `Switching inertia: users may complain about ${altText} yet continue using it because it is familiar or free.`,
      'Scope creep: building features before proving the core value proposition is necessary.',
    ],
    missingInformation: [
      `How much time or money ${idea.targetAudience} actually lost on this problem in the past 30 days.`,
      'Specific trigger moment when a user decides current alternatives are no longer good enough.',
      'Decision-maker vs. end-user distinction (especially if someone else controls budget or approval).',
    ],
    suggestedExperiments: [
      {
        title: '10 Unbiased Discovery Interviews',
        method: 'Customer Discovery',
        goal: `Interview 10 people matching "${idea.targetAudience}" about their last 2 experiences with this problem—without mentioning "${idea.name}".`,
      },
      {
        title: 'Concierge / Manual Workflow Pilot',
        method: 'Concierge MVP',
        goal: `Deliver the promised outcome manually for 3–5 users using forms, spreadsheets, or direct messaging to test real willingness to act.`,
      },
      {
        title: 'Value Proposition Smoke Test',
        method: 'Landing Page / Waitlist Test',
        goal: 'Share a plain 1-page summary of the problem and offer an early pilot sign-up to measure real intent beyond polite compliments.',
      },
    ],
  };
}

interface RawAnalyzeResponse {
  problemClarity?: string;
  targetCustomerAnalysis?: string;
  customerPainPoints?: string[];
  existingAlternativesAnalysis?: string;
  proposedSolutionAssessment?: string;
  keyAssumptions?: string[];
  potentialRisks?: string[];
  missingInformation?: string[];
  suggestedExperiments?: Array<{
    title: string;
    method: string;
    goal: string;
  }>;
}

/**
 * LIVE GEMINI AI ENGINE (calls Express backend /api/ai/analyze-idea)
 * Throws a descriptive error if GEMINI_API_KEY is not configured or the request fails.
 */
export async function runLiveGeminiAnalysis(
  idea: StartupIdea,
  onProgress?: (percent: number, stageLabel: string) => void,
  authHeaders: Record<string, string> = {}
): Promise<IdeaAnalysis> {
  onProgress?.(25, 'Sending idea details to Gemini AI backend...');

  const data = await postAiEndpoint<RawAnalyzeResponse>(
    '/api/ai/analyze-idea',
    {
      idea,
      focus: `Industry: ${idea.industry}. Geographic market: ${idea.geographicMarket || 'Not specified'}.`,
    },
    authHeaders
  );

  onProgress?.(88, 'Structuring 9-section validation analysis...');
  onProgress?.(100, 'Gemini AI hypotheses complete.');

  return {
    id: createId('analysis'),
    ideaId: idea.id,
    engine: 'gemini',
    generatedAt: new Date().toISOString(),
    problemClarity:
      data.problemClarity || 'Review problem specificity and trigger frequency.',
    targetCustomerAnalysis:
      data.targetCustomerAnalysis ||
      `Target audience: ${idea.targetAudience} (${idea.geographicMarket || 'Pilot region'}).`,
    customerPainPoints:
      Array.isArray(data.customerPainPoints) && data.customerPainPoints.length > 0
        ? data.customerPainPoints
        : [idea.whyImportant || 'Pain severity requires verification through customer interviews.'],
    existingAlternativesAnalysis:
      data.existingAlternativesAnalysis ||
      `Current alternatives noted: ${idea.currentAlternatives || 'None listed'}.`,
    proposedSolutionAssessment:
      data.proposedSolutionAssessment || `Proposed concept: ${idea.proposedSolution}`,
    keyAssumptions:
      Array.isArray(data.keyAssumptions) && data.keyAssumptions.length > 0
        ? data.keyAssumptions
        : ['Target customers feel this problem acutely enough to try an early pilot.'],
    potentialRisks:
      Array.isArray(data.potentialRisks) && data.potentialRisks.length > 0
        ? data.potentialRisks
        : ['Unverified customer willingness to switch from existing workflows.'],
    missingInformation:
      Array.isArray(data.missingInformation) && data.missingInformation.length > 0
        ? data.missingInformation
        : ['What happened the last time a user experienced this problem?'],
    suggestedExperiments:
      Array.isArray(data.suggestedExperiments) && data.suggestedExperiments.length > 0
        ? data.suggestedExperiments
        : [
            {
              title: 'Discovery Interview Sprint',
              method: 'Customer Interviews',
              goal: 'Validate problem frequency and current spending across 10 conversations.',
            },
          ],
  };
}

export interface GeneratedCanvasPayload {
  title: string;
  customerSegment: string;
  problemStatement: string;
  existingAlternatives: string;
  proposedSolution: string;
  keyAssumptions: string[];
  expectedOutcomes: string[];
  unansweredQuestions: string[];
  mentorNotes: string;
}

export async function generateProblemCanvasWithAI(
  idea: StartupIdea,
  authHeaders: Record<string, string> = {}
): Promise<GeneratedCanvasPayload> {
  return postAiEndpoint<GeneratedCanvasPayload>(
    '/api/ai/problem-canvas',
    { idea },
    authHeaders
  );
}

export async function identifyTargetCustomersWithAI(
  idea: StartupIdea,
  authHeaders: Record<string, string> = {}
): Promise<TargetCustomerProfile> {
  return postAiEndpoint<TargetCustomerProfile>(
    '/api/ai/target-customers',
    { idea },
    authHeaders
  );
}

export interface GeneratedAssumptionItem {
  assumption: string;
  hypothesis: string;
  evidenceRequired: string;
  experimentDesign: string;
  nextActions: string;
  riskLevel: string;
}

export async function generateAssumptionsWithAI(
  idea: StartupIdea,
  authHeaders: Record<string, string> = {}
): Promise<GeneratedAssumptionItem[]> {
  const res = await postAiEndpoint<{ items?: GeneratedAssumptionItem[] }>(
    '/api/ai/assumptions-experiments',
    { idea },
    authHeaders
  );
  return Array.isArray(res.items) ? res.items : [];
}

export interface GeneratedCompetitorsResult {
  landscapeNote: string;
  competitors: Array<Omit<CompetitorEntry, 'id' | 'ideaId' | 'createdAt'>>;
}

export async function generateCompetitorsWithAI(
  idea: StartupIdea,
  existingNames: string[],
  authHeaders: Record<string, string> = {}
): Promise<GeneratedCompetitorsResult> {
  const res = await postAiEndpoint<{
    landscapeNote?: string;
    competitors?: Array<Partial<Omit<CompetitorEntry, 'id' | 'ideaId' | 'createdAt'>>>;
  }>('/api/ai/competitors', { idea, existingNames }, authHeaders);

  const normalized = (res.competitors ?? [])
    .filter((c) => Boolean(c.name?.trim()))
    .map((c) => ({
      name: String(c.name ?? '').trim(),
      productDescription: String(c.productDescription ?? '').trim(),
      targetCustomers: String(c.targetCustomers ?? '').trim(),
      pricingInfo: String(c.pricingInfo ?? '').trim(),
      strengths: String(c.strengths ?? '').trim(),
      weaknesses: String(c.weaknesses ?? '').trim(),
      differentiation: String(c.differentiation ?? '').trim(),
      priceScore: Math.min(10, Math.max(1, Math.round(Number(c.priceScore) || 5))),
      focusScore: Math.min(10, Math.max(1, Math.round(Number(c.focusScore) || 5))),
    }));

  return {
    landscapeNote: res.landscapeNote || '',
    competitors: normalized,
  };
}

export async function generateInterviewQuestionsWithAI(
  idea: StartupIdea,
  authHeaders: Record<string, string> = {}
): Promise<InterviewQuestion[]> {
  const res = await postAiEndpoint<{
    questions?: Array<{ question: string; theme: string; listeningCue?: string }>;
  }>('/api/ai/interview-questions', { idea }, authHeaders);

  const validThemes = new Set<string>(INTERVIEW_THEMES);
  const now = new Date().toISOString();

  return (res.questions ?? [])
    .filter((q) => Boolean(q.question?.trim()))
    .map((q, idx) => ({
      id: createId('iq'),
      ideaId: idea.id,
      question: q.question.trim(),
      theme: validThemes.has(q.theme)
        ? (q.theme as InterviewTheme)
        : INTERVIEW_THEMES[idx % INTERVIEW_THEMES.length],
      createdAt: now,
    }));
}

export async function synthesizeValidationReportWithAI(
  payload: {
    idea: StartupIdea;
    canvas?: ProblemCanvas | null;
    analysis?: IdeaAnalysis | null;
    competitors?: CompetitorEntry[];
    competitorsCount: number;
    questions?: InterviewQuestion[];
    completedInterviews: InterviewSession[];
    plannedInterviewsCount: number;
    validations: ValidationItem[];
    interviewInsights?: InterviewInsightsReport | null;
  },
  authHeaders: Record<string, string> = {}
): Promise<ValidationReportSnapshot> {
  const questionById = new Map((payload.questions ?? []).map((q) => [q.id, q]));

  const res = await postAiEndpoint<{
    evidenceStrength?: ValidationReportSnapshot['evidenceStrength'];
    executiveSummary?: string;
    keyFindings?: string[];
    criticalGaps?: string[];
    recommendedNextSteps?: string[];
    detailedSections?: FinalReportDetailedSections;
  }>(
    '/api/ai/validation-report',
    {
      idea: payload.idea,
      canvas: payload.canvas ?? null,
      analysis: payload.analysis ?? null,
      competitors: (payload.competitors ?? []).map((c) => ({
        name: c.name,
        productDescription: c.productDescription,
        targetCustomers: c.targetCustomers,
        pricingInfo: c.pricingInfo,
        strengths: c.strengths,
        weaknesses: c.weaknesses,
        differentiation: c.differentiation,
      })),
      competitorsCount: payload.competitorsCount,
      questions: (payload.questions ?? []).map((q) => ({
        id: q.id,
        question: q.question,
        theme: q.theme,
      })),
      completedInterviews: payload.completedInterviews.map((session) => ({
        participantLabel: session.participantLabel,
        participantSegment: session.participantSegment,
        scheduledDate: session.scheduledDate,
        notes: session.notes,
        responses: Object.entries(session.responses ?? {})
          .filter(([, answer]) => Boolean(answer?.trim()))
          .map(([questionId, answer]) => {
            const q = questionById.get(questionId);
            return {
              questionId,
              question: q?.question ?? 'Interview Question',
              theme: q?.theme ?? '',
              answer: answer.trim(),
            };
          }),
      })),
      plannedInterviewsCount: payload.plannedInterviewsCount,
      validations: payload.validations.map((v) => ({
        assumption: v.assumption,
        hypothesis: v.hypothesis,
        experimentDesign: v.experimentDesign,
        status: v.status,
        confidenceLevel: v.confidenceLevel,
        observations: v.observations,
        results: v.results,
        nextActions: v.nextActions,
      })),
      interviewInsights: payload.interviewInsights
        ? {
            analysisSummary: payload.interviewInsights.analysisSummary,
            recurringPainPoints: payload.interviewInsights.recurringPainPoints,
            contradictions: payload.interviewInsights.contradictions,
            unansweredQuestions: payload.interviewInsights.unansweredQuestions,
            genuineInterestSignals:
              payload.interviewInsights.sentimentBehavioralSummary?.genuineInterestSignals ?? [],
            expressedFrustrations:
              payload.interviewInsights.sentimentBehavioralSummary?.expressedFrustrations ?? [],
          }
        : null,
    },
    authHeaders
  );

  const validStrengths: ValidationReportSnapshot['evidenceStrength'][] = [
    'Early / Unverified',
    'Emerging Signal',
    'Mixed / Pivoting',
    'Strong Signal',
  ];

  const evidenceStrength =
    res.evidenceStrength && validStrengths.includes(res.evidenceStrength)
      ? res.evidenceStrength
      : 'Early / Unverified';

  return {
    id: createId('rep'),
    ideaId: payload.idea.id,
    evidenceStrength,
    executiveSummary:
      res.executiveSummary ||
      'Insufficient logged evidence yet. Complete customer interviews and experiments to evaluate market signal.',
    keyFindings: Array.isArray(res.keyFindings) ? res.keyFindings : [],
    criticalGaps: Array.isArray(res.criticalGaps) ? res.criticalGaps : [],
    recommendedNextSteps: Array.isArray(res.recommendedNextSteps)
      ? res.recommendedNextSteps
      : [],
    generatedAt: new Date().toISOString(),
    ...(res.detailedSections ? { detailedSections: res.detailedSections } : {}),
  };
}

export async function runInterviewInsightsWithAI(
  payload: {
    ideas: StartupIdea[];
    questions: InterviewQuestion[];
    interviews: InterviewSession[];
    validations: ValidationItem[];
    filters: {
      ideaId: string;
      selectedInterviewIds?: string[];
      segment?: string;
      dateFrom?: string;
      dateTo?: string;
    };
  },
  authHeaders: Record<string, string> = {}
): Promise<InterviewInsightsReport> {
  return postAiEndpoint<InterviewInsightsReport>(
    '/api/ai/interview-insights',
    payload,
    authHeaders
  );
}

/**
 * Offline fallback template generator: 10 structured, non-leading interview questions
 * covering all 7 required themes.
 */
export function generateUnbiasedInterviewQuestions(idea: StartupIdea): InterviewQuestion[] {
  const now = new Date().toISOString();
  const topic = idea.name;
  const alt = idea.currentAlternatives?.trim() || 'your current tools or workflow';

  const blueprint: Array<{ theme: InterviewTheme; question: string }> = [
    {
      theme: 'Problem Understanding',
      question: `Tell me about the last time you ran into a challenge related to ${idea.industry.toLowerCase()} workflows like "${topic}". What actually happened?`,
    },
    {
      theme: 'Problem Understanding',
      question: 'What was the most frustrating or stressful part of that experience for you?',
    },
    {
      theme: 'Existing Behavior',
      question: 'Walk me through step by step what you currently do from start to finish when this situation comes up.',
    },
    {
      theme: 'Existing Behavior',
      question: 'Who else is involved when you handle this, and where do things usually slow down or break?',
    },
    {
      theme: 'Current Alternatives',
      question: `Right now, how do you rely on ${alt} to cope with this? What do you like or dislike about it?`,
    },
    {
      theme: 'Problem Frequency',
      question: 'How many times did this come up for you over the past month or semester?',
    },
    {
      theme: 'Financial / Time Impact',
      question: 'Roughly how much time or money did dealing with this cost you the last time it occurred?',
    },
    {
      theme: 'Previous Attempts',
      question: 'Have you tried any other tools, apps, or workarounds to solve this before? What made you stop or keep using them?',
    },
    {
      theme: 'Previous Attempts',
      question: 'If you have not looked for a better solution yet, what has kept this lower on your priority list?',
    },
    {
      theme: 'Desired Improvements',
      question: 'If you could fix one part of your current workflow tomorrow, what concrete outcome would matter most to you?',
    },
  ];

  return blueprint.map((item) => ({
    id: createId('iq'),
    ideaId: idea.id,
    question: item.question,
    theme: item.theme,
    createdAt: now,
  }));
}
