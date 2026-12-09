import { ThinkingLevel, Type, type GoogleGenAI } from '@google/genai';
import {
  GEMINI_MODEL_NAME,
  MENTOR_SYSTEM_INSTRUCTION,
  generateWithRetry,
} from '../config/gemini.ts';
import { calculateValidationScore } from '../../src/services/validationScoring.ts';

export interface StructuredIdeaInput {
  name?: string;
  title?: string;
  industry?: string;
  problemDescription?: string;
  problemStatement?: string;
  targetAudience?: string;
  proposedSolution?: string;
  currentAlternatives?: string;
  whyImportant?: string;
  geographicMarket?: string;
}

const VALID_INTERVIEW_THEMES = [
  'Problem Understanding',
  'Existing Behavior',
  'Current Alternatives',
  'Problem Frequency',
  'Financial / Time Impact',
  'Previous Attempts',
  'Desired Improvements',
] as const;

function buildIdeaContext(idea: StructuredIdeaInput, focus?: string): string {
  const title = idea.name || idea.title || 'Untitled Startup Idea';
  const problem = idea.problemDescription || idea.problemStatement || 'Not specified';
  return [
    `Startup Idea: ${title}`,
    `Industry: ${idea.industry || 'Not specified'}`,
    `Geographic Market: ${idea.geographicMarket || 'Not specified'}`,
    `Target Audience: ${idea.targetAudience || 'Not specified'}`,
    `Problem Description: ${problem}`,
    `Why It Matters: ${idea.whyImportant || 'Not specified'}`,
    `Current Alternatives: ${idea.currentAlternatives || 'Not specified'}`,
    `Proposed Solution: ${idea.proposedSolution || 'Not specified'}`,
    focus ? `Additional Focus: ${focus}` : '',
  ]
    .filter(Boolean)
    .join('\n');
}

function parseJsonResponse<T>(text: string | undefined, fallback: T): T {
  const cleaned = (text ?? '').trim();
  if (!cleaned) return fallback;
  try {
    return JSON.parse(cleaned) as T;
  } catch {
    return fallback;
  }
}

export async function analyzeStartupIdea(
  ai: GoogleGenAI,
  idea: StructuredIdeaInput,
  focus?: string
) {
  const context = buildIdeaContext(idea, focus);
  const response = await generateWithRetry(() =>
    ai.models.generateContent({
      model: GEMINI_MODEL_NAME,
      contents: `Conduct a structured, evidence-first entrepreneurship analysis of this startup idea. Every point must be framed as a testable hypothesis or diagnostic gap.\n\n${context}`,
      config: {
        systemInstruction: MENTOR_SYSTEM_INSTRUCTION,
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            problemClarity: {
              type: Type.STRING,
              description: '2-3 sentence critique of how clear, urgent, and specific the problem statement is.',
            },
            targetCustomerAnalysis: {
              type: Type.STRING,
              description: '2-3 sentence analysis of the target segment, narrowing to an initial reachable beachhead cohort.',
            },
            customerPainPoints: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
              description: '3-4 concrete pain points or friction hypotheses.',
            },
            existingAlternativesAnalysis: {
              type: Type.STRING,
              description: '2-3 sentence assessment of current alternatives and switching inertia.',
            },
            proposedSolutionAssessment: {
              type: Type.STRING,
              description: '2-3 sentence critique of the proposed solution and how to test it manually before building.',
            },
            keyAssumptions: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
              description: '4 critical assumptions that must hold true (include desirability, feasibility, viability).',
            },
            potentialRisks: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
              description: '3-4 concrete risks or blind spots.',
            },
            missingInformation: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
              description: '3-4 crucial facts the founder has not verified yet.',
            },
            suggestedExperiments: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  title: { type: Type.STRING, description: 'Short experiment title.' },
                  method: { type: Type.STRING, description: 'Practical low-cost validation method.' },
                  goal: { type: Type.STRING, description: 'Falsifiable goal and signal to observe in <=7 days.' },
                },
                required: ['title', 'method', 'goal'],
              },
              description: '3 low-cost validation experiments runnable in under 7 days.',
            },
          },
          required: [
            'problemClarity',
            'targetCustomerAnalysis',
            'customerPainPoints',
            'existingAlternativesAnalysis',
            'proposedSolutionAssessment',
            'keyAssumptions',
            'potentialRisks',
            'missingInformation',
            'suggestedExperiments',
          ],
        },
      },
    })
  );

  return parseJsonResponse(response.text, {});
}

export async function generateProblemCanvas(
  ai: GoogleGenAI,
  params: { rawIdea?: string; idea?: StructuredIdeaInput }
) {
  const promptContent = params.rawIdea?.trim()
    ? `Convert this raw startup idea into a structured 8-block Problem Validation Canvas:\n\n"${params.rawIdea.trim()}"`
    : `Generate or sharpen a structured 8-block Problem Validation Canvas for this startup idea:\n\n${buildIdeaContext(params.idea ?? {})}`;

  const response = await generateWithRetry(() =>
    ai.models.generateContent({
      model: GEMINI_MODEL_NAME,
      contents: promptContent,
      config: {
        systemInstruction: MENTOR_SYSTEM_INSTRUCTION,
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            title: { type: Type.STRING, description: 'Short startup idea title (3-6 words).' },
            customerSegment: {
              type: Type.STRING,
              description: 'Specific initial beachhead user segment (avoid saying everyone).',
            },
            problemStatement: {
              type: Type.STRING,
              description: 'Concrete pain point, trigger event, and frequency.',
            },
            existingAlternatives: {
              type: Type.STRING,
              description: 'Tools, spreadsheets, or manual workarounds users rely on today.',
            },
            proposedSolution: {
              type: Type.STRING,
              description: 'Minimal initial solution hypothesis.',
            },
            keyAssumptions: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
              description: '3-4 critical testable assumptions.',
            },
            expectedOutcomes: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
              description: '2-3 measurable behaviour or outcome signals if the solution works.',
            },
            unansweredQuestions: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
              description: '3-4 open discovery questions to answer in customer interviews.',
            },
            mentorNotes: {
              type: Type.STRING,
              description: '1-2 sentences on what to verify first.',
            },
          },
          required: [
            'title',
            'customerSegment',
            'problemStatement',
            'existingAlternatives',
            'proposedSolution',
            'keyAssumptions',
            'expectedOutcomes',
            'unansweredQuestions',
            'mentorNotes',
          ],
        },
      },
    })
  );

  return parseJsonResponse(response.text, {});
}

export async function identifyTargetCustomers(ai: GoogleGenAI, idea: StructuredIdeaInput) {
  const context = buildIdeaContext(idea);
  const response = await generateWithRetry(() =>
    ai.models.generateContent({
      model: GEMINI_MODEL_NAME,
      contents: `Identify the sharpest beachhead target customer profile and discovery outreach strategy for this startup idea:\n\n${context}`,
      config: {
        systemInstruction: MENTOR_SYSTEM_INSTRUCTION,
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            primaryBeachhead: {
              type: Type.STRING,
              description: 'Narrowest high-urgency first user cohort to interview this week.',
            },
            secondarySegments: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
              description: '2 adjacent segments to defer until beachhead is validated.',
            },
            buyerVsUser: {
              type: Type.STRING,
              description: 'Clarification on who feels the pain vs. who approves or pays.',
            },
            triggerEvents: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
              description: '2-3 concrete moments that make this problem urgent.',
            },
            whereToFindThem: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
              description: '3 specific places or communities to recruit 10 interviewees.',
            },
            disqualifyingTraits: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
              description: '2-3 traits indicating someone is NOT in the target segment.',
            },
          },
          required: [
            'primaryBeachhead',
            'secondarySegments',
            'buyerVsUser',
            'triggerEvents',
            'whereToFindThem',
            'disqualifyingTraits',
          ],
        },
      },
    })
  );

  return parseJsonResponse(response.text, {});
}

export async function identifyAssumptionsAndExperiments(
  ai: GoogleGenAI,
  idea: StructuredIdeaInput
) {
  const context = buildIdeaContext(idea);
  const response = await generateWithRetry(() =>
    ai.models.generateContent({
      model: GEMINI_MODEL_NAME,
      contents: `Identify 4 high-risk assumptions for this startup idea and pair each with a falsifiable hypothesis, required evidence threshold, and 7-day low-cost experiment design.\n\n${context}`,
      config: {
        systemInstruction: MENTOR_SYSTEM_INSTRUCTION,
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            items: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  assumption: { type: Type.STRING, description: 'Clear statement of what must be true.' },
                  hypothesis: { type: Type.STRING, description: 'Falsifiable test prediction with a threshold.' },
                  evidenceRequired: { type: Type.STRING, description: 'Concrete observation needed to support or challenge.' },
                  experimentDesign: { type: Type.STRING, description: 'Practical <=7-day test method.' },
                  nextActions: { type: Type.STRING, description: 'Immediate next concrete action for the founder.' },
                  riskLevel: { type: Type.STRING, description: 'High, Medium, or Low.' },
                },
                required: [
                  'assumption',
                  'hypothesis',
                  'evidenceRequired',
                  'experimentDesign',
                  'nextActions',
                  'riskLevel',
                ],
              },
            },
          },
          required: ['items'],
        },
      },
    })
  );

  return parseJsonResponse<{ items: unknown[] }>(response.text, { items: [] });
}

export async function generateCompetitorFramework(
  ai: GoogleGenAI,
  idea: StructuredIdeaInput,
  existingNames: string[] = []
) {
  const context = buildIdeaContext(idea);
  const skipClause =
    existingNames.length > 0
      ? `\nAvoid duplicating these already-logged competitors: ${existingNames.join(', ')}.`
      : '';

  const response = await generateWithRetry(() =>
    ai.models.generateContent({
      model: GEMINI_MODEL_NAME,
      contents: `Suggest 3 realistic competitor archetypes or status-quo alternatives that target users likely use today for this startup idea. Include direct products and manual workarounds (e.g., spreadsheets, messaging groups). Clearly frame differentiation as a hypothesis to verify.${skipClause}\n\n${context}`,
      config: {
        systemInstruction: MENTOR_SYSTEM_INSTRUCTION,
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            landscapeNote: {
              type: Type.STRING,
              description: '1-2 sentence mentor guidance on verifying why users tolerate current alternatives.',
            },
            competitors: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  name: { type: Type.STRING, description: 'Competitor or alternative name.' },
                  productDescription: { type: Type.STRING, description: 'What this alternative does today.' },
                  targetCustomers: { type: Type.STRING, description: 'Who primarily uses it.' },
                  pricingInfo: { type: Type.STRING, description: 'Typical pricing model or free workaround cost.' },
                  strengths: { type: Type.STRING, description: 'Why users stick with it.' },
                  weaknesses: { type: Type.STRING, description: 'Key friction or gaps.' },
                  differentiation: { type: Type.STRING, description: 'Differentiation hypothesis to test.' },
                  priceScore: { type: Type.INTEGER, description: 'Integer 1 (Free/Low) to 10 (Enterprise/Expensive).' },
                  focusScore: { type: Type.INTEGER, description: 'Integer 1 (Broad/General) to 10 (Niche Specialist).' },
                },
                required: [
                  'name',
                  'productDescription',
                  'targetCustomers',
                  'pricingInfo',
                  'strengths',
                  'weaknesses',
                  'differentiation',
                  'priceScore',
                  'focusScore',
                ],
              },
            },
          },
          required: ['landscapeNote', 'competitors'],
        },
      },
    })
  );

  return parseJsonResponse<{ landscapeNote: string; competitors: unknown[] }>(response.text, {
    landscapeNote: '',
    competitors: [],
  });
}

export async function generateInterviewQuestionsAI(
  ai: GoogleGenAI,
  idea: StructuredIdeaInput
) {
  const context = buildIdeaContext(idea);
  const response = await generateWithRetry(() =>
    ai.models.generateContent({
      model: GEMINI_MODEL_NAME,
      contents: `Generate 10 open-ended, non-leading customer discovery interview questions tailored to this startup idea (Mom-Test style: ask about past behaviour, real costs, and workarounds—never pitch the solution or ask "would you use/buy").
Each question's theme MUST be exactly one of:
${VALID_INTERVIEW_THEMES.map((t) => `- ${t}`).join('\n')}
Cover all 7 themes across the 10 questions.\n\n${context}`,
      config: {
        systemInstruction: MENTOR_SYSTEM_INSTRUCTION,
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            questions: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  question: { type: Type.STRING, description: 'Open-ended, non-leading interview question.' },
                  theme: {
                    type: Type.STRING,
                    description: `Must be one of: ${VALID_INTERVIEW_THEMES.join(', ')}`,
                  },
                  listeningCue: { type: Type.STRING, description: 'Brief cue for what factual signal to note.' },
                },
                required: ['question', 'theme', 'listeningCue'],
              },
            },
          },
          required: ['questions'],
        },
      },
    })
  );

  const parsed = parseJsonResponse<{
    questions: Array<{ question: string; theme: string; listeningCue?: string }>;
  }>(response.text, { questions: [] });

  const validSet = new Set<string>(VALID_INTERVIEW_THEMES);
  return {
    questions: (parsed.questions ?? []).map((q, idx) => ({
      question: q.question,
      theme: validSet.has(q.theme)
        ? q.theme
        : VALID_INTERVIEW_THEMES[idx % VALID_INTERVIEW_THEMES.length],
      listeningCue: q.listeningCue || '',
    })),
  };
}

export interface FinalValidationReportPayload {
  idea: StructuredIdeaInput;
  canvas?: {
    customerSegment?: string;
    problemStatement?: string;
    existingAlternatives?: string;
    proposedSolution?: string;
    keyAssumptions?: string[];
    expectedOutcomes?: string[];
    evidenceCollected?: string[];
    unansweredQuestions?: string[];
  } | null;
  analysis?: {
    problemClarity?: string;
    targetCustomerAnalysis?: string;
    customerPainPoints?: string[];
    existingAlternativesAnalysis?: string;
    proposedSolutionAssessment?: string;
    keyAssumptions?: string[];
    potentialRisks?: string[];
    missingInformation?: string[];
  } | null;
  competitors?: Array<{
    name: string;
    productDescription?: string;
    targetCustomers?: string;
    pricingInfo?: string;
    strengths?: string;
    weaknesses?: string;
    differentiation?: string;
  }>;
  competitorsCount: number;
  questions?: Array<{
    id?: string;
    question: string;
    theme?: string;
  }>;
  completedInterviews: Array<{
    participantLabel: string;
    participantSegment?: string;
    scheduledDate?: string;
    notes: string;
    responses?: Array<{
      questionId?: string;
      question?: string;
      theme?: string;
      answer: string;
    }>;
  }>;
  plannedInterviewsCount: number;
  validations: Array<{
    assumption: string;
    hypothesis?: string;
    experimentDesign?: string;
    status: string;
    confidenceLevel: string;
    observations: string;
    results: string;
    nextActions?: string;
  }>;
  interviewInsights?: {
    analysisSummary?: string;
    recurringPainPoints?: Array<{
      title: string;
      participantCount?: number;
      relevantParticipantsTotal?: number;
      percentage?: number;
      aiInterpretation?: string;
    }>;
    contradictions?: Array<{
      topic: string;
      implication?: string;
    }>;
    unansweredQuestions?: string[];
    genuineInterestSignals?: string[];
    expressedFrustrations?: string[];
  } | null;
}

type EvidenceStrengthValue =
  | 'Early / Unverified'
  | 'Emerging Signal'
  | 'Mixed / Pivoting'
  | 'Strong Signal';

function cleanStr(val: unknown, fallback = ''): string {
  return typeof val === 'string' && val.trim() ? val.trim() : fallback;
}

function cleanStrArray(val: unknown, max = 8): string[] {
  if (!Array.isArray(val)) return [];
  return val
    .map((item) => (typeof item === 'string' ? item.trim() : ''))
    .filter(Boolean)
    .slice(0, max);
}

function clampBounded(val: string, maxLen: number): string {
  const s = val.trim();
  if (s.length <= maxLen) return s;
  return `${s.slice(0, Math.max(0, maxLen - 3)).trim()}...`;
}

export async function synthesizeValidationReport(
  ai: GoogleGenAI,
  payload: FinalValidationReportPayload
) {
  const context = buildIdeaContext(payload.idea);
  const startupName = cleanStr(payload.idea.name || payload.idea.title, 'Untitled Startup Idea');
  const problemInput = cleanStr(
    payload.canvas?.problemStatement || payload.idea.problemDescription || payload.idea.problemStatement,
    'Not specified'
  );
  const solutionInput = cleanStr(
    payload.canvas?.proposedSolution || payload.idea.proposedSolution,
    'Not specified'
  );
  const targetCustomersInput = cleanStr(
    payload.canvas?.customerSegment || payload.idea.targetAudience,
    'Not specified'
  );

  const competitors = Array.isArray(payload.competitors) ? payload.competitors : [];
  const effectiveCompetitorCount = Math.max(competitors.length, Number(payload.competitorsCount) || 0);
  const completedInterviews = Array.isArray(payload.completedInterviews)
    ? payload.completedInterviews
    : [];
  const validations = Array.isArray(payload.validations) ? payload.validations : [];

  const supportedValidations = validations.filter((v) => v.status === 'Supported by evidence');
  const challengedValidations = validations.filter((v) => v.status === 'Challenged by evidence');
  const untestedValidations = validations.filter(
    (v) => v.status !== 'Supported by evidence' && v.status !== 'Challenged by evidence'
  );
  const canvasEvidence = cleanStrArray(payload.canvas?.evidenceCollected, 15);

  const interviewDetailsText =
    completedInterviews.length > 0
      ? completedInterviews
          .slice(0, 12)
          .map((i, idx) => {
            const qaLines = (i.responses ?? [])
              .filter((r) => cleanStr(r.answer))
              .slice(0, 8)
              .map(
                (r) =>
                  `    Q${r.theme ? ` [${r.theme}]` : ''}: ${cleanStr(r.question, 'Interview question')}\n    A: ${cleanStr(r.answer)}`
              )
              .join('\n');
            return [
              `- Participant ${idx + 1}: ${cleanStr(i.participantLabel, 'Participant')} (${cleanStr(i.participantSegment, 'General')}, ${cleanStr(i.scheduledDate, 'Date not logged')})`,
              i.notes ? `  Notes: ${i.notes}` : '',
              qaLines,
            ]
              .filter(Boolean)
              .join('\n');
          })
          .join('\n')
      : 'ZERO completed interviews logged. Do NOT invent any participant responses, quotes, or interview patterns.';

  const competitorDetailsText =
    competitors.length > 0
      ? competitors
          .slice(0, 10)
          .map(
            (c) =>
              `- ${c.name} | Pricing: ${c.pricingInfo || 'N/A'} | Target: ${c.targetCustomers || 'N/A'} | Strengths: ${c.strengths || 'N/A'} | Weaknesses: ${c.weaknesses || 'N/A'} | Differentiation: ${c.differentiation || 'N/A'}`
          )
          .join('\n')
      : `0 structured competitor records logged (effective count: ${effectiveCompetitorCount}). Current alternatives noted by founder: ${cleanStr(payload.idea.currentAlternatives, 'None specified')}. Do NOT fabricate named competitors.`;

  const validationDetailsText =
    validations.length > 0
      ? validations
          .slice(0, 15)
          .map(
            (v) =>
              `- [${v.status} | Confidence: ${v.confidenceLevel}] Assumption: ${v.assumption}${v.hypothesis ? ` | Hypothesis: ${v.hypothesis}` : ''}${v.observations ? ` | Observations: ${v.observations}` : ''}${v.results ? ` | Results: ${v.results}` : ''}`
          )
          .join('\n')
      : '0 validation tracker experiments logged.';

  const insightsSectionText = payload.interviewInsights
    ? [
        `AI Interview Insights Summary: ${cleanStr(payload.interviewInsights.analysisSummary)}`,
        payload.interviewInsights.recurringPainPoints?.length
          ? `Recurring Pain Points:\n${payload.interviewInsights.recurringPainPoints
              .slice(0, 6)
              .map(
                (p) =>
                  `- ${p.title} (${p.participantCount ?? 0}/${p.relevantParticipantsTotal ?? 0}, ${p.percentage ?? 0}%): ${p.aiInterpretation ?? ''}`
              )
              .join('\n')}`
          : '',
        payload.interviewInsights.contradictions?.length
          ? `Interview Contradictions:\n${payload.interviewInsights.contradictions
              .slice(0, 4)
              .map((c) => `- ${c.topic}: ${c.implication ?? ''}`)
              .join('\n')}`
          : '',
        payload.interviewInsights.genuineInterestSignals?.length
          ? `Interest Signals: ${payload.interviewInsights.genuineInterestSignals.slice(0, 5).join('; ')}`
          : '',
        payload.interviewInsights.expressedFrustrations?.length
          ? `Expressed Frustrations: ${payload.interviewInsights.expressedFrustrations.slice(0, 5).join('; ')}`
          : '',
        payload.interviewInsights.unansweredQuestions?.length
          ? `Unanswered Questions: ${payload.interviewInsights.unansweredQuestions.slice(0, 5).join('; ')}`
          : '',
      ]
        .filter(Boolean)
        .join('\n')
    : 'No saved AI Interview Insights report yet.';

  const canvasAndAnalysisText = [
    payload.canvas
      ? `Problem Canvas Key Assumptions: ${(payload.canvas.keyAssumptions ?? []).join('; ') || 'None'}\nCanvas Evidence Collected: ${canvasEvidence.join('; ') || 'None'}\nCanvas Unanswered Questions: ${(payload.canvas.unansweredQuestions ?? []).join('; ') || 'None'}`
      : '',
    payload.analysis
      ? `Prior Idea Analysis Pain Points: ${(payload.analysis.customerPainPoints ?? []).join('; ') || 'None'}\nPrior Analysis Risks: ${(payload.analysis.potentialRisks ?? []).join('; ') || 'None'}\nPrior Analysis Missing Info: ${(payload.analysis.missingInformation ?? []).join('; ') || 'None'}`
      : '',
  ]
    .filter(Boolean)
    .join('\n');

  const plannedStubs = Array.from(
    { length: Math.max(0, Number(payload.plannedInterviewsCount) || 0) },
    (_, idx) => ({
      participantLabel: `Planned Interview ${idx + 1}`,
      status: 'Planned',
      notes: '',
    })
  );

  const scoreBreakdown = calculateValidationScore({
    idea: payload.idea,
    canvas: payload.canvas ?? null,
    competitors,
    questions: payload.questions,
    interviews: [
      ...completedInterviews.map((s) => ({
        ...s,
        status: 'Completed',
      })),
      ...plannedStubs,
    ],
    validations,
    interviewInsights: payload.interviewInsights ?? null,
  });

  const deterministicScoreSummary = [
    `Total Deterministic Score: ${scoreBreakdown.totalScore}/100 (${scoreBreakdown.status})`,
    `Confidence: ${scoreBreakdown.confidenceLevel}${scoreBreakdown.isPreliminary ? ` | Preliminary (${scoreBreakdown.preliminaryReason})` : ''}`,
    ...scoreBreakdown.categories.map(
      (c) => `- ${c.code}. ${c.name}: ${c.score}/${c.maxScore} (${c.summary})`
    ),
    `Missing Evidence: ${scoreBreakdown.missingEvidence.join('; ') || 'None'}`,
  ].join('\n');

  const prompt = `Generate a comprehensive, strictly evidence-grounded Startup Validation Final Report covering Sections A through K.

STRICT TRUTH & ANTI-INFLATION RULES:
1. NEVER fabricate customer interviews, quotes, survey statistics, competitor names, or experiment results.
2. Clearly distinguish Founder Inputs, User-Collected Evidence, and AI Analysis/Estimates.
3. Respect the fixed deterministic Validation Score and category breakdown below (${scoreBreakdown.totalScore}/100 — ${scoreBreakdown.status}). Explain why the evidence supports or limits this exact score without inventing a different score.
4. Keep every bullet concise, specific to this startup, and honest about what has and has not been proven.

--- DETERMINISTIC VALIDATION SCORE BREAKDOWN (FIXED BY EVIDENCE RUBRIC) ---
${deterministicScoreSummary}

--- FOUNDER IDEA WORKSPACE ---
${context}

--- CANVAS & PRIOR ANALYSIS ---
${canvasAndAnalysisText || 'None recorded.'}

--- CUSTOMER INTERVIEWS (${completedInterviews.length} Completed, ${Number(payload.plannedInterviewsCount) || 0} Planned) ---
${interviewDetailsText}

--- SAVED AI INTERVIEW INSIGHTS ---
${insightsSectionText}

--- VALIDATION TRACKER (${validations.length} total: ${supportedValidations.length} supported, ${challengedValidations.length} challenged, ${untestedValidations.length} testing/untested) ---
${validationDetailsText}

--- COMPETITOR RESEARCH (${competitors.length} logged entries) ---
${competitorDetailsText}`;

  const response = await generateWithRetry(() =>
    ai.models.generateContent({
      model: GEMINI_MODEL_NAME,
      contents: prompt,
      config: {
        systemInstruction: MENTOR_SYSTEM_INSTRUCTION,
        thinkingConfig: { thinkingLevel: ThinkingLevel.MEDIUM },
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            evidenceStrength: {
              type: Type.STRING,
              description:
                'One of: Early / Unverified, Emerging Signal, Mixed / Pivoting, Strong Signal',
            },
            executiveSummary: {
              type: Type.OBJECT,
              properties: {
                startupIdea: {
                  type: Type.STRING,
                  description: 'Concise 1-2 sentence summary of the startup concept.',
                },
                overallAssessment: {
                  type: Type.STRING,
                  description:
                    '3-4 sentence honest executive assessment grounded strictly in actual collected evidence.',
                },
              },
              required: ['startupIdea', 'overallAssessment'],
            },
            problemValidation: {
              type: Type.OBJECT,
              properties: {
                customerPainPoints: { type: Type.ARRAY, items: { type: Type.STRING } },
                interviewEvidenceSummary: {
                  type: Type.ARRAY,
                  items: { type: Type.STRING },
                  description:
                    'Only actual evidence from interviews/canvas, or explicit note that none exists yet.',
                },
                isProblemSignificant: {
                  type: Type.STRING,
                  description:
                    'Honest assessment of whether evidence shows this problem is frequent/severe or still unverified.',
                },
                remainingAssumptions: { type: Type.ARRAY, items: { type: Type.STRING } },
              },
              required: [
                'customerPainPoints',
                'interviewEvidenceSummary',
                'isProblemSignificant',
                'remainingAssumptions',
              ],
            },
            solutionAnalysis: {
              type: Type.OBJECT,
              properties: {
                howItSolvesProblem: { type: Type.STRING },
                mainFeatures: { type: Type.ARRAY, items: { type: Type.STRING } },
                benefits: { type: Type.ARRAY, items: { type: Type.STRING } },
                limitations: { type: Type.ARRAY, items: { type: Type.STRING } },
              },
              required: ['howItSolvesProblem', 'mainFeatures', 'benefits', 'limitations'],
            },
            customerInterviewAnalysis: {
              type: Type.OBJECT,
              properties: {
                commonPainPoints: { type: Type.ARRAY, items: { type: Type.STRING } },
                repeatedPatterns: { type: Type.ARRAY, items: { type: Type.STRING } },
                positiveFeedback: { type: Type.ARRAY, items: { type: Type.STRING } },
                negativeFeedback: { type: Type.ARRAY, items: { type: Type.STRING } },
                customerInterestLevel: {
                  type: Type.STRING,
                  description:
                    'Honest assessment of observed interest (or explicit statement if 0 completed interviews).',
                },
              },
              required: [
                'commonPainPoints',
                'repeatedPatterns',
                'positiveFeedback',
                'negativeFeedback',
                'customerInterestLevel',
              ],
            },
            validationTrackerAnalysis: {
              type: Type.OBJECT,
              properties: {
                resultsAndObservationsSummary: { type: Type.STRING },
              },
              required: ['resultsAndObservationsSummary'],
            },
            competitorAnalysis: {
              type: Type.OBJECT,
              properties: {
                comparisonSummary: {
                  type: Type.STRING,
                  description:
                    'Comparison grounded strictly in logged competitors or founder-noted alternatives.',
                },
                differentiationOpportunities: { type: Type.ARRAY, items: { type: Type.STRING } },
              },
              required: ['comparisonSummary', 'differentiationOpportunities'],
            },
            marketOpportunity: {
              type: Type.OBJECT,
              properties: {
                targetSegment: { type: Type.STRING },
                customerNeeds: { type: Type.ARRAY, items: { type: Type.STRING } },
                potentialOpportunity: {
                  type: Type.STRING,
                  description:
                    'Qualitative opportunity assessment explicitly labeled as AI analysis/estimate, without inventing market size numbers.',
                },
                assumptionsAndLimitations: { type: Type.ARRAY, items: { type: Type.STRING } },
              },
              required: [
                'targetSegment',
                'customerNeeds',
                'potentialOpportunity',
                'assumptionsAndLimitations',
              ],
            },
            risksAndChallenges: {
              type: Type.OBJECT,
              properties: {
                productRisks: { type: Type.ARRAY, items: { type: Type.STRING } },
                marketRisks: { type: Type.ARRAY, items: { type: Type.STRING } },
                customerAdoptionRisks: { type: Type.ARRAY, items: { type: Type.STRING } },
                competitorRisks: { type: Type.ARRAY, items: { type: Type.STRING } },
                technicalOperationalRisks: { type: Type.ARRAY, items: { type: Type.STRING } },
              },
              required: [
                'productRisks',
                'marketRisks',
                'customerAdoptionRisks',
                'competitorRisks',
                'technicalOperationalRisks',
              ],
            },
            aiRecommendations: {
              type: Type.OBJECT,
              properties: {
                whatToImprove: { type: Type.ARRAY, items: { type: Type.STRING } },
                whatToTestNext: { type: Type.ARRAY, items: { type: Type.STRING } },
                unverifiedAssumptions: { type: Type.ARRAY, items: { type: Type.STRING } },
                howFeedbackImprovesProduct: { type: Type.ARRAY, items: { type: Type.STRING } },
                founderPriorities: { type: Type.ARRAY, items: { type: Type.STRING } },
              },
              required: [
                'whatToImprove',
                'whatToTestNext',
                'unverifiedAssumptions',
                'howFeedbackImprovesProduct',
                'founderPriorities',
              ],
            },
            verdict: {
              type: Type.OBJECT,
              properties: {
                supportingEvidence: { type: Type.ARRAY, items: { type: Type.STRING } },
                majorWeaknesses: { type: Type.ARRAY, items: { type: Type.STRING } },
                verdictExplanation: { type: Type.STRING },
              },
              required: ['supportingEvidence', 'majorWeaknesses', 'verdictExplanation'],
            },
            nextSteps: {
              type: Type.OBJECT,
              properties: {
                immediate: { type: Type.ARRAY, items: { type: Type.STRING } },
                shortTerm: { type: Type.ARRAY, items: { type: Type.STRING } },
                longTerm: { type: Type.ARRAY, items: { type: Type.STRING } },
              },
              required: ['immediate', 'shortTerm', 'longTerm'],
            },
          },
          required: [
            'evidenceStrength',
            'executiveSummary',
            'problemValidation',
            'solutionAnalysis',
            'customerInterviewAnalysis',
            'validationTrackerAnalysis',
            'competitorAnalysis',
            'marketOpportunity',
            'risksAndChallenges',
            'aiRecommendations',
            'verdict',
            'nextSteps',
          ],
        },
      },
    })
  );

  const raw = parseJsonResponse<Record<string, unknown>>(response.text, {});
  const execRaw = (raw.executiveSummary ?? {}) as Record<string, unknown>;
  const probRaw = (raw.problemValidation ?? {}) as Record<string, unknown>;
  const solRaw = (raw.solutionAnalysis ?? {}) as Record<string, unknown>;
  const intRaw = (raw.customerInterviewAnalysis ?? {}) as Record<string, unknown>;
  const valRaw = (raw.validationTrackerAnalysis ?? {}) as Record<string, unknown>;
  const compRaw = (raw.competitorAnalysis ?? {}) as Record<string, unknown>;
  const mktRaw = (raw.marketOpportunity ?? {}) as Record<string, unknown>;
  const riskRaw = (raw.risksAndChallenges ?? {}) as Record<string, unknown>;
  const recRaw = (raw.aiRecommendations ?? {}) as Record<string, unknown>;
  const verdictRaw = (raw.verdict ?? {}) as Record<string, unknown>;
  const nextRaw = (raw.nextSteps ?? {}) as Record<string, unknown>;

  const completedCount = completedInterviews.length;
  const supportedCount = supportedValidations.length;
  const challengedCount = challengedValidations.length;

  const calibratedScore = scoreBreakdown.totalScore;
  const calibratedStatus = scoreBreakdown.status;
  const calibratedConfidence = scoreBreakdown.confidenceLevel;
  const isPreliminary = scoreBreakdown.isPreliminary;

  let calibratedStrength: EvidenceStrengthValue = 'Emerging Signal';
  if (
    scoreBreakdown.totalScore <= 30 ||
    (scoreBreakdown.metrics.qualityCompletedInterviews < 2 &&
      supportedCount === 0 &&
      challengedCount === 0)
  ) {
    calibratedStrength = 'Early / Unverified';
  } else if (challengedCount > supportedCount) {
    calibratedStrength = 'Mixed / Pivoting';
  } else if (scoreBreakdown.totalScore >= 71 && !isPreliminary) {
    calibratedStrength = 'Strong Signal';
  }

  const detailedSections = {
    executiveSummary: {
      startupName,
      startupIdea: cleanStr(
        execRaw.startupIdea,
        `${startupName}: ${solutionInput}`
      ),
      problemBeingSolved: problemInput,
      proposedSolution: solutionInput,
      targetCustomers: targetCustomersInput,
      overallAssessment: cleanStr(
        execRaw.overallAssessment,
        'Initial validation synthesis completed. Review collected evidence versus remaining assumptions before scaling build effort.'
      ),
    },
    problemValidation: {
      problemDescription: problemInput,
      customerPainPoints:
        cleanStrArray(probRaw.customerPainPoints).length > 0
          ? cleanStrArray(probRaw.customerPainPoints)
          : cleanStrArray(payload.analysis?.customerPainPoints, 6),
      interviewEvidenceSummary:
        completedCount === 0 && canvasEvidence.length === 0
          ? ['No completed customer interviews or canvas evidence logged yet.']
          : cleanStrArray(probRaw.interviewEvidenceSummary).length > 0
            ? cleanStrArray(probRaw.interviewEvidenceSummary)
            : canvasEvidence.slice(0, 5),
      isProblemSignificant: cleanStr(
        probRaw.isProblemSignificant,
        completedCount === 0
          ? 'Not yet verified — conduct discovery interviews to confirm problem severity and frequency.'
          : 'Preliminary signal based on completed customer conversations; continue testing frequency and cost.'
      ),
      remainingAssumptions:
        cleanStrArray(probRaw.remainingAssumptions).length > 0
          ? cleanStrArray(probRaw.remainingAssumptions)
          : untestedValidations.slice(0, 5).map((v) => v.assumption),
    },
    solutionAnalysis: {
      proposedSolution: solutionInput,
      howItSolvesProblem: cleanStr(
        solRaw.howItSolvesProblem,
        `Addresses the stated problem for ${targetCustomersInput} via: ${solutionInput}`
      ),
      mainFeatures: cleanStrArray(solRaw.mainFeatures, 6),
      benefits: cleanStrArray(solRaw.benefits, 6),
      limitations: cleanStrArray(solRaw.limitations, 6),
    },
    customerInterviewAnalysis: {
      commonPainPoints:
        completedCount === 0
          ? ['No completed interviews yet — pain points remain unverified hypotheses.']
          : cleanStrArray(intRaw.commonPainPoints, 6),
      repeatedPatterns:
        completedCount === 0
          ? ['No repeated patterns available until at least 2–3 interviews are completed.']
          : cleanStrArray(intRaw.repeatedPatterns, 6),
      positiveFeedback:
        completedCount === 0
          ? ['None recorded yet (0 completed interviews).']
          : cleanStrArray(intRaw.positiveFeedback, 6),
      negativeFeedback:
        completedCount === 0
          ? ['None recorded yet (0 completed interviews).']
          : cleanStrArray(intRaw.negativeFeedback, 6),
      customerInterestLevel:
        completedCount === 0
          ? 'Unverified (0 completed interviews logged).'
          : cleanStr(intRaw.customerInterestLevel, 'Moderate / Mixed based on logged sessions.'),
    },
    validationTrackerAnalysis: {
      resultsAndObservationsSummary: cleanStr(
        valRaw.resultsAndObservationsSummary,
        validations.length === 0
          ? 'No assumptions or experiments logged in the Validation Tracker yet.'
          : `${validations.length} assumption(s) tracked: ${supportedCount} supported, ${challengedCount} challenged, ${untestedValidations.length} still testing or untested.`
      ),
      validatedAssumptions: supportedValidations.map(
        (v) => `${v.assumption}${v.results ? ` — ${v.results}` : ''}`
      ),
      invalidatedAssumptions: challengedValidations.map(
        (v) => `${v.assumption}${v.results ? ` — ${v.results}` : ''}`
      ),
      untestedAssumptions: untestedValidations.map((v) => `[${v.status}] ${v.assumption}`),
    },
    competitorAnalysis: {
      comparisonSummary: cleanStr(
        compRaw.comparisonSummary,
        competitors.length === 0
          ? `No structured competitors logged yet. Alternatives noted by founder: ${cleanStr(payload.idea.currentAlternatives, 'None listed')}.`
          : `Compared against ${competitors.length} logged competitor(s) / alternatives.`
      ),
      differentiationOpportunities: cleanStrArray(compRaw.differentiationOpportunities, 6),
    },
    marketOpportunity: {
      targetSegment: cleanStr(mktRaw.targetSegment, targetCustomersInput),
      customerNeeds: cleanStrArray(mktRaw.customerNeeds, 6),
      potentialOpportunity: cleanStr(
        mktRaw.potentialOpportunity,
        'AI analysis: validate willingness to pay and switching urgency within a narrow beachhead segment before estimating broader market scale.'
      ),
      assumptionsAndLimitations: cleanStrArray(mktRaw.assumptionsAndLimitations, 6),
    },
    risksAndChallenges: {
      productRisks: cleanStrArray(riskRaw.productRisks, 4),
      marketRisks: cleanStrArray(riskRaw.marketRisks, 4),
      customerAdoptionRisks: cleanStrArray(riskRaw.customerAdoptionRisks, 4),
      competitorRisks: cleanStrArray(riskRaw.competitorRisks, 4),
      technicalOperationalRisks: cleanStrArray(riskRaw.technicalOperationalRisks, 4),
    },
    aiRecommendations: {
      whatToImprove: cleanStrArray(recRaw.whatToImprove, 5),
      whatToTestNext: cleanStrArray(recRaw.whatToTestNext, 5),
      unverifiedAssumptions: cleanStrArray(recRaw.unverifiedAssumptions, 5),
      howFeedbackImprovesProduct: cleanStrArray(recRaw.howFeedbackImprovesProduct, 5),
      founderPriorities: cleanStrArray(recRaw.founderPriorities, 5),
    },
    verdict: {
      validationScore: calibratedScore,
      status: calibratedStatus,
      supportingEvidence:
        cleanStrArray(verdictRaw.supportingEvidence, 6).length > 0
          ? cleanStrArray(verdictRaw.supportingEvidence, 6)
          : scoreBreakdown.positiveFactors.slice(0, 5),
      majorWeaknesses:
        cleanStrArray(verdictRaw.majorWeaknesses, 6).length > 0
          ? cleanStrArray(verdictRaw.majorWeaknesses, 6)
          : scoreBreakdown.missingEvidence.slice(0, 5),
      confidenceLevel: calibratedConfidence,
      isPreliminary,
      verdictExplanation: isPreliminary
        ? `${scoreBreakdown.preliminaryReason ?? 'Preliminary assessment:'} ${cleanStr(verdictRaw.verdictExplanation, 'More direct customer discovery and completed validation experiments are required.')}`
        : cleanStr(
            verdictRaw.verdictExplanation,
            'Verdict reflects the deterministic category scores across interviews, customer interest, solution tests, competitor research, and completed validation experiments.'
          ),
      scoreBreakdown,
    },
    nextSteps: {
      immediate: cleanStrArray(nextRaw.immediate, 4),
      shortTerm: cleanStrArray(nextRaw.shortTerm, 4),
      longTerm: cleanStrArray(nextRaw.longTerm, 4),
    },
  };

  // Build Firestore-compatible bounded string lists (max 15 items, <= 460 chars each)
  // so Firestore security rules remain strictly satisfied with zero schema changes.
  const keyFindings = [
    `[Verdict | Score: ${calibratedScore}/100 | Status: ${calibratedStatus} | Confidence: ${calibratedConfidence} | Preliminary: ${isPreliminary ? 'Yes' : 'No'}] ${detailedSections.verdict.verdictExplanation}`,
    ...detailedSections.verdict.supportingEvidence
      .slice(0, 2)
      .map((s) => `[Supporting Evidence] ${s}`),
    `[Problem Validation] ${detailedSections.problemValidation.isProblemSignificant}`,
    `[Solution Analysis] ${detailedSections.solutionAnalysis.howItSolvesProblem}`,
    ...detailedSections.solutionAnalysis.benefits
      .slice(0, 2)
      .map((b) => `[Solution Benefit] ${b}`),
    ...detailedSections.customerInterviewAnalysis.repeatedPatterns
      .slice(0, 2)
      .map((p) => `[Interview Pattern] ${p}`),
    `[Interest Level] ${detailedSections.customerInterviewAnalysis.customerInterestLevel}`,
    `[Validation Tracker] ${detailedSections.validationTrackerAnalysis.resultsAndObservationsSummary}`,
    `[Competitor Comparison] ${detailedSections.competitorAnalysis.comparisonSummary}`,
    ...detailedSections.competitorAnalysis.differentiationOpportunities
      .slice(0, 2)
      .map((d) => `[Differentiation] ${d}`),
    `[Market Opportunity] ${detailedSections.marketOpportunity.potentialOpportunity}`,
  ]
    .map((item) => clampBounded(item, 460))
    .slice(0, 15);

  const criticalGaps = [
    ...detailedSections.verdict.majorWeaknesses
      .slice(0, 3)
      .map((w) => `[Major Weakness] ${w}`),
    ...detailedSections.solutionAnalysis.limitations
      .slice(0, 2)
      .map((l) => `[Solution Limitation] ${l}`),
    ...detailedSections.risksAndChallenges.productRisks
      .slice(0, 2)
      .map((r) => `[Product Risk] ${r}`),
    ...detailedSections.risksAndChallenges.marketRisks
      .slice(0, 2)
      .map((r) => `[Market Risk] ${r}`),
    ...detailedSections.risksAndChallenges.customerAdoptionRisks
      .slice(0, 2)
      .map((r) => `[Adoption Risk] ${r}`),
    ...detailedSections.risksAndChallenges.competitorRisks
      .slice(0, 2)
      .map((r) => `[Competitor Risk] ${r}`),
    ...detailedSections.risksAndChallenges.technicalOperationalRisks
      .slice(0, 1)
      .map((r) => `[Technical/Ops Risk] ${r}`),
    ...detailedSections.marketOpportunity.assumptionsAndLimitations
      .slice(0, 1)
      .map((m) => `[Market Limitation] ${m}`),
  ]
    .map((item) => clampBounded(item, 460))
    .slice(0, 15);

  const recommendedNextSteps = [
    ...detailedSections.nextSteps.immediate
      .slice(0, 3)
      .map((s) => `[Immediate] ${s}`),
    ...detailedSections.nextSteps.shortTerm
      .slice(0, 3)
      .map((s) => `[Short-Term] ${s}`),
    ...detailedSections.nextSteps.longTerm
      .slice(0, 3)
      .map((s) => `[Long-Term] ${s}`),
    ...detailedSections.aiRecommendations.whatToImprove
      .slice(0, 2)
      .map((s) => `[Improve Product] ${s}`),
    ...detailedSections.aiRecommendations.whatToTestNext
      .slice(0, 2)
      .map((s) => `[Test Next] ${s}`),
    ...detailedSections.aiRecommendations.founderPriorities
      .slice(0, 2)
      .map((s) => `[Founder Priority] ${s}`),
  ]
    .map((item) => clampBounded(item, 460))
    .slice(0, 15);

  return {
    evidenceStrength: calibratedStrength,
    executiveSummary: clampBounded(detailedSections.executiveSummary.overallAssessment, 2300),
    keyFindings,
    criticalGaps,
    recommendedNextSteps,
    detailedSections,
  };
}

export async function runLegacyValidateMode(
  ai: GoogleGenAI,
  params: {
    mode: 'canvas' | 'analyze' | 'assumptions' | 'interviews' | 'experiments';
    rawIdea?: string;
    idea?: StructuredIdeaInput;
    focus?: string;
  }
) {
  const { mode, rawIdea, idea, focus } = params;
  if (mode === 'canvas') {
    const data = await generateProblemCanvas(ai, { rawIdea, idea });
    return { mode, data };
  }

  const context = buildIdeaContext(idea ?? {}, focus);

  if (mode === 'analyze') {
    const full = (await analyzeStartupIdea(ai, idea ?? {}, focus)) as Record<string, unknown>;
    return {
      mode,
      data: {
        summary: full.problemClarity ?? '',
        blindSpots: full.potentialRisks ?? [],
        strongestNextStep:
          Array.isArray(full.suggestedExperiments) && full.suggestedExperiments[0]
            ? (full.suggestedExperiments[0] as { goal?: string }).goal ?? ''
            : '',
        mentorQuestions: full.missingInformation ?? [],
        fullAnalysis: full,
      },
    };
  }

  if (mode === 'assumptions') {
    const response = await generateWithRetry(() =>
      ai.models.generateContent({
        model: GEMINI_MODEL_NAME,
        contents: `Identify 4 critical assumptions that must hold true for this startup idea to work.\n\n${context}`,
        config: {
          systemInstruction: MENTOR_SYSTEM_INSTRUCTION,
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              assumptions: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    statement: { type: Type.STRING },
                    riskLevel: { type: Type.STRING },
                    rationale: { type: Type.STRING },
                  },
                  required: ['statement', 'riskLevel', 'rationale'],
                },
              },
            },
            required: ['assumptions'],
          },
        },
      })
    );
    return { mode, data: parseJsonResponse(response.text, { assumptions: [] }) };
  }

  if (mode === 'interviews') {
    const res = await generateInterviewQuestionsAI(ai, idea ?? {});
    return {
      mode,
      data: {
        questions: res.questions.map((q) => ({
          text: q.question,
          category: q.theme,
          note: q.listeningCue,
        })),
      },
    };
  }

  const expData = await identifyAssumptionsAndExperiments(ai, idea ?? {});
  return {
    mode,
    data: {
      experiments: (expData.items as Array<Record<string, string>>).slice(0, 3).map((e) => ({
        hypothesis: e.hypothesis,
        method: e.experimentDesign,
        guidance: e.nextActions,
      })),
    },
  };
}
