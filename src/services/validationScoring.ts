import type {
  CompetitorEntry,
  ConfidenceLevel,
  InterviewInsightsReport,
  InterviewQuestion,
  InterviewSession,
  ProblemCanvas,
  StartupIdea,
  ValidationItem,
  ValidationScoreBand,
  ValidationScoreBreakdown,
  ValidationScoreCategory,
} from '../types/validator';

/**
 * Shared Pure Deterministic Validation Scoring Engine (Frontend + Backend)
 *
 * Weights (Total = 100):
 *  A. Problem Validation         (0–25)
 *  B. Customer Interest          (0–20)
 *  C. Solution Validation        (0–20)
 *  D. Market & Competitor Res.   (0–15)
 *  E. Validation Experiments     (0–20)
 *
 * Strictly ignores AI-generated IdeaAnalysis guesses, empty records, planned interviews,
 * and untested assumptions so scores only reflect verified customer and experiment evidence.
 */

export interface ScoringInterviewResponseItem {
  questionId?: string;
  question?: string;
  theme?: string;
  answer?: string;
}

export interface ScoringInterviewInput {
  id?: string;
  participantLabel?: string;
  participantSegment?: string;
  status?: string;
  notes?: string;
  responses?: Record<string, string> | ScoringInterviewResponseItem[];
}

export interface ScoringCompetitorInput {
  name?: string;
  productDescription?: string;
  targetCustomers?: string;
  pricingInfo?: string;
  strengths?: string;
  weaknesses?: string;
  differentiation?: string;
}

export interface ScoringValidationInput {
  assumption?: string;
  hypothesis?: string;
  evidenceRequired?: string;
  experimentDesign?: string;
  observations?: string;
  results?: string;
  confidenceLevel?: ConfidenceLevel | string;
  status?: string;
}

export interface ScoringInsightsInput {
  analysisSummary?: string;
  recurringPainPoints?: Array<{
    title?: string;
    participantCount?: number;
    relevantParticipantsTotal?: number;
  }>;
  contradictions?: Array<{ topic?: string }>;
  genuineInterestSignals?: string[];
  expressedFrustrations?: string[];
  sentimentBehavioralSummary?: {
    genuineInterestSignals?: string[];
    expressedFrustrations?: string[];
    toolLimitations?: string[];
    repeatedWorkarounds?: string[];
  };
}

export interface ValidationScoringInput {
  idea?: Partial<StartupIdea> | null;
  canvas?: Partial<ProblemCanvas> | null;
  competitors?: Array<CompetitorEntry | ScoringCompetitorInput>;
  questions?: Array<{ id?: string; question?: string; theme?: string }>;
  interviews?: Array<InterviewSession | ScoringInterviewInput>;
  validations?: Array<ValidationItem | ScoringValidationInput>;
  interviewInsights?: InterviewInsightsReport | ScoringInsightsInput | null;
}

const PLACEHOLDER_TEXTS = new Set([
  'na',
  'n/a',
  'none',
  'nil',
  'null',
  'tbd',
  'todo',
  'pending',
  'pending audit',
  'not started',
  'not yet started',
  'not tested',
  'not specified',
  'nothing yet',
  'no observations',
  'no observations recorded yet',
  'no results',
  'none yet',
  'test',
  'testing',
  'placeholder',
  'asdf',
]);

function normalizeText(value: unknown): string {
  return typeof value === 'string' ? value.trim() : '';
}

function isSubstantive(value: unknown, minLen = 12): boolean {
  const s = normalizeText(value);
  if (s.length < minLen) return false;
  const lower = s.toLowerCase().replace(/[.!?,;:]+$/g, '').trim();
  if (PLACEHOLDER_TEXTS.has(lower)) return false;
  // Reject repeated single-character or keyboard-smash noise
  if (/^(.)\1{4,}$/.test(lower)) return false;
  return true;
}

function normalizeAnswers(
  rawResponses: Record<string, string> | ScoringInterviewResponseItem[] | undefined,
  questionMap: Map<string, { question: string; theme: string }>
): Array<{ theme: string; question: string; answer: string }> {
  if (!rawResponses) return [];
  if (Array.isArray(rawResponses)) {
    return rawResponses
      .map((r) => {
        const qMeta = r.questionId ? questionMap.get(r.questionId) : undefined;
        return {
          theme: normalizeText(r.theme || qMeta?.theme),
          question: normalizeText(r.question || qMeta?.question),
          answer: normalizeText(r.answer),
        };
      })
      .filter((r) => isSubstantive(r.answer, 8));
  }
  return Object.entries(rawResponses)
    .map(([qId, ans]) => {
      const qMeta = questionMap.get(qId);
      return {
        theme: normalizeText(qMeta?.theme),
        question: normalizeText(qMeta?.question),
        answer: normalizeText(ans),
      };
    })
    .filter((r) => isSubstantive(r.answer, 8));
}

export function getValidationBand(score: number): ValidationScoreBand {
  const s = Math.max(0, Math.min(100, Math.round(score)));
  if (s <= 30) return 'Very Early Validation';
  if (s <= 50) return 'Needs More Validation';
  if (s <= 70) return 'Some Promising Evidence';
  if (s <= 85) return 'Strong Validation Evidence';
  return 'Very Strong Validation Evidence';
}

const NEGATED_INTEREST_PATTERNS = [
  /\bnot interested\b/i,
  /\bwouldn'?t pay\b/i,
  /\bwould not pay\b/i,
  /\bwon'?t pay\b/i,
  /\bwouldn'?t use\b/i,
  /\bwould not use\b/i,
  /\bwon'?t switch\b/i,
  /\bwouldn'?t switch\b/i,
  /\bno budget\b/i,
  /\bdon'?t need\b/i,
  /\bdo not need\b/i,
  /\bnot a priority\b/i,
  /\blow priority\b/i,
  /\bfine with current\b/i,
  /\bhappy with current\b/i,
  /\bno need\b/i,
  /\bunlikely to adopt\b/i,
  /\bunlikely to use\b/i,
  /\bnot worth\b/i,
];

const STRONG_COMMITMENT_PATTERNS = [
  /\bsign(?:ed)?\s*up\b/i,
  /\bwaitlist\b/i,
  /\bpre-?order\b/i,
  /\bpilot\b/i,
  /\bbeta\b/i,
  /\bwilling to pay\b/i,
  /\bwould pay\b/i,
  /\bpaid\b/i,
  /\bsubscribe\b/i,
  /\bcount me in\b/i,
  /\bsend me\b/i,
  /\bwhen (?:is it|can i)\b/i,
  /\btry (?:it|this)\b/i,
  /\bwant to use\b/i,
  /\bbudget allocated\b/i,
  /\blisting(?:s)? received\b/i,
];

const MODERATE_INTEREST_PATTERNS = [
  /\binterested\b/i,
  /\bwould love\b/i,
  /\bhelpful\b/i,
  /\bsave(?:s)? (?:me|us)?\s*(?:time|money|\$|\d)/i,
  /\bneed(?:ed)? a better\b/i,
  /\bactively looking\b/i,
  /\bfrustrated\b/i,
  /\bexcited\b/i,
];

const PROBLEM_VALIDATION_KEYWORDS =
  /\b(problem|pain|frustrat|spend|spent|cost|time|hour|delay|frequent|often|struggle|manual|broken|buyback|wasted|hardest|bottleneck|risk)\b/i;

const INTEREST_VALIDATION_KEYWORDS =
  /\b(willing|pay|price|pricing|waitlist|sign ?up|pre-?order|demand|budget|buy|purchase|commit|interest|switch|subscribe)\b/i;

const SOLUTION_VALIDATION_KEYWORDS =
  /\b(solution|prototype|mvp|pilot|concierge|demo|landing|usability|workflow|feature|tool|platform|board|form|matching|listings|lend|swap|adopt|onboarding|interface)\b/i;

export function calculateValidationScore(input: ValidationScoringInput): ValidationScoreBreakdown {
  const idea = input.idea ?? {};
  const canvas = input.canvas ?? null;
  const rawCompetitors = Array.isArray(input.competitors) ? input.competitors : [];
  const rawQuestions = Array.isArray(input.questions) ? input.questions : [];
  const rawInterviews = Array.isArray(input.interviews) ? input.interviews : [];
  const rawValidations = Array.isArray(input.validations) ? input.validations : [];
  const insights = input.interviewInsights ?? null;

  const questionMap = new Map<string, { question: string; theme: string }>();
  for (const q of rawQuestions) {
    if (q.id) {
      questionMap.set(q.id, { question: normalizeText(q.question), theme: normalizeText(q.theme) });
    }
  }

  // Deduplicate substantive completed interviews
  const seenInterviewFingerprints = new Set<string>();
  let duplicateInterviewsSkipped = 0;
  let emptyOrPlannedInterviews = 0;

  interface ProcessedInterview {
    label: string;
    segment: string;
    notes: string;
    answers: Array<{ theme: string; question: string; answer: string }>;
    combinedText: string;
  }

  const qualityInterviews: ProcessedInterview[] = [];

  for (const session of rawInterviews) {
    // On server validation-report endpoint, completedInterviews may omit `status`
    const status = session.status ?? 'Completed';
    if (status !== 'Completed') {
      emptyOrPlannedInterviews += 1;
      continue;
    }

    const notes = normalizeText(session.notes);
    const answers = normalizeAnswers(session.responses, questionMap);
    const hasNotes = isSubstantive(notes, 15);

    if (!hasNotes && answers.length === 0) {
      emptyOrPlannedInterviews += 1;
      continue;
    }

    const fingerprint = `${hasNotes ? notes.toLowerCase() : ''}||${answers
      .map((a) => a.answer.toLowerCase())
      .sort()
      .join('|')}`;

    if (seenInterviewFingerprints.has(fingerprint)) {
      duplicateInterviewsSkipped += 1;
      continue;
    }
    seenInterviewFingerprints.add(fingerprint);

    const segment = normalizeText(session.participantSegment);
    const label = normalizeText(session.participantLabel) || 'Interview Participant';
    const combinedText = [notes, ...answers.map((a) => a.answer)].filter(Boolean).join(' ');

    qualityInterviews.push({
      label,
      segment,
      notes,
      answers,
      combinedText,
    });
  }

  const uniqueSegmentSet = new Set(
    qualityInterviews
      .map((i) => i.segment.toLowerCase())
      .filter((s) => s.length >= 3 && s !== 'general' && s !== 'other')
  );
  const uniqueSegmentsCount = uniqueSegmentSet.size;

  // Deduplicate substantive canvas evidence items
  const canvasEvidenceItems = Array.from(
    new Set(
      (canvas?.evidenceCollected ?? [])
        .map((e) => normalizeText(e))
        .filter((e) => isSubstantive(e, 12))
    )
  );

  // Deduplicate validations by lowercase assumption
  const seenAssumptions = new Set<string>();
  const uniqueValidations: Array<{
    assumption: string;
    hypothesis: string;
    experimentDesign: string;
    observations: string;
    results: string;
    status: string;
    confidenceLevel: string;
    hasSubstantiveObs: boolean;
    hasSubstantiveRes: boolean;
    hasDesignAndHyp: boolean;
    combinedContext: string;
  }> = [];

  for (const v of rawValidations) {
    const assumption = normalizeText(v.assumption);
    if (!assumption) continue;
    const key = assumption.toLowerCase();
    if (seenAssumptions.has(key)) continue;
    seenAssumptions.add(key);

    const hypothesis = normalizeText(v.hypothesis);
    const experimentDesign = normalizeText(v.experimentDesign);
    const observations = normalizeText(v.observations);
    const results = normalizeText(v.results);
    const hasSubstantiveObs = isSubstantive(observations, 15);
    const hasSubstantiveRes = isSubstantive(results, 12);
    const hasDesignAndHyp = isSubstantive(experimentDesign, 10) && isSubstantive(hypothesis, 10);

    uniqueValidations.push({
      assumption,
      hypothesis,
      experimentDesign,
      observations,
      results,
      status: normalizeText(v.status) || 'Not tested',
      confidenceLevel: normalizeText(v.confidenceLevel) || 'Low',
      hasSubstantiveObs,
      hasSubstantiveRes,
      hasDesignAndHyp,
      combinedContext: `${assumption} ${hypothesis} ${experimentDesign} ${observations} ${results}`,
    });
  }

  const supportedValidations = uniqueValidations.filter(
    (v) => v.status === 'Supported by evidence'
  );
  const challengedValidations = uniqueValidations.filter(
    (v) => v.status === 'Challenged by evidence'
  );
  const testingValidations = uniqueValidations.filter((v) => v.status === 'Testing');
  const untestedValidations = uniqueValidations.filter((v) => v.status === 'Not tested');

  const completedExperimentsWithResults = [...supportedValidations, ...challengedValidations].filter(
    (v) => v.hasSubstantiveObs || v.hasSubstantiveRes
  );

  // =========================================================================
  // A. PROBLEM VALIDATION (0–25 points)
  // =========================================================================
  const problemSupporting: string[] = [];
  const problemMissing: string[] = [];

  let effectiveProblemInterviewWeight = 0;
  let frequencyImpactAnswersCount = 0;

  for (const session of qualityInterviews) {
    const problemAnswers = session.answers.filter((a) =>
      [
        'Problem Understanding',
        'Existing Behavior',
        'Problem Frequency',
        'Financial / Time Impact',
        'Previous Attempts',
      ].includes(a.theme)
    );
    const freqImpact = session.answers.filter((a) =>
      ['Problem Frequency', 'Financial / Time Impact'].includes(a.theme)
    );
    frequencyImpactAnswersCount += freqImpact.length;

    const hasProblemContext =
      problemAnswers.length > 0 ||
      (isSubstantive(session.notes, 20) &&
        (PROBLEM_VALIDATION_KEYWORDS.test(session.notes) || session.answers.length === 0));

    if (hasProblemContext) {
      effectiveProblemInterviewWeight +=
        problemAnswers.length >= 2 || (problemAnswers.length >= 1 && isSubstantive(session.notes, 20))
          ? 1.0
          : 0.7;
    }
  }

  const problemInterviewPts = Math.min(13, Math.round(effectiveProblemInterviewWeight * 2.2));
  if (qualityInterviews.length > 0) {
    problemSupporting.push(
      `${qualityInterviews.length} completed customer interview(s) with recorded notes or responses.`
    );
  } else {
    problemMissing.push('Completed customer interviews confirming pain frequency and severity.');
  }

  // Segment diversity (up to 2 pts) + recurring pattern confirmation (up to 3 pts)
  const segmentDiversityPts = uniqueSegmentsCount >= 2 ? 2 : qualityInterviews.length > 0 ? 1 : 0;
  if (uniqueSegmentsCount >= 2) {
    problemSupporting.push(`${uniqueSegmentsCount} distinct customer segments represented in interviews.`);
  } else if (qualityInterviews.length > 0) {
    problemMissing.push('Interviews across at least 2 distinct sub-segments to verify generalizability.');
  }

  const verifiedRecurringPains = (insights?.recurringPainPoints ?? []).filter(
    (p) => (p.participantCount ?? 0) >= 2
  );
  let recurringPatternPts = 0;
  if (verifiedRecurringPains.length > 0) {
    recurringPatternPts = verifiedRecurringPains.length >= 2 ? 3 : 2;
    problemSupporting.push(
      `${verifiedRecurringPains.length} recurring pain point(s) verified across multiple participants.`
    );
  } else if (qualityInterviews.length >= 2 && frequencyImpactAnswersCount >= 2) {
    recurringPatternPts = 3;
    problemSupporting.push(
      `Problem frequency and financial/time impact answered across ${frequencyImpactAnswersCount} response(s).`
    );
  } else if (frequencyImpactAnswersCount >= 1) {
    recurringPatternPts = 1;
  }

  if (recurringPatternPts < 2) {
    problemMissing.push(
      'Repeated confirmation of problem frequency or financial/time cost across multiple interviews.'
    );
  }

  // Canvas direct evidence (up to 4 pts)
  const canvasProblemPts = Math.min(4, canvasEvidenceItems.length * 2);
  if (canvasEvidenceItems.length > 0) {
    problemSupporting.push(
      `${canvasEvidenceItems.length} direct field evidence item(s) documented in Problem Canvas.`
    );
  } else {
    problemMissing.push('Direct observation entries in Problem Canvas "Evidence Collected".');
  }

  // Problem-related supported validation tests with documented results (up to 3 pts)
  const supportedProblemTests = supportedValidations.filter(
    (v) =>
      (v.hasSubstantiveObs || v.hasSubstantiveRes) &&
      (PROBLEM_VALIDATION_KEYWORDS.test(v.combinedContext) ||
        (!SOLUTION_VALIDATION_KEYWORDS.test(v.combinedContext) &&
          !INTEREST_VALIDATION_KEYWORDS.test(v.combinedContext)))
  );
  const problemTestPts = supportedProblemTests.length > 0 ? 3 : 0;
  if (supportedProblemTests.length > 0) {
    problemSupporting.push(
      `${supportedProblemTests.length} problem assumption(s) supported by documented experiment results.`
    );
  }

  const problemScore = Math.min(
    25,
    problemInterviewPts + segmentDiversityPts + recurringPatternPts + canvasProblemPts + problemTestPts
  );

  // =========================================================================
  // B. CUSTOMER INTEREST (0–20 points)
  // =========================================================================
  const interestSupporting: string[] = [];
  const interestMissing: string[] = [];

  let positiveSignalParticipants = 0;
  let negativeSignalParticipants = 0;
  let strongCommitmentCount = 0;
  let moderateInterestCount = 0;

  for (const session of qualityInterviews) {
    const text = session.combinedText;
    const isNegative = NEGATED_INTEREST_PATTERNS.some((re) => re.test(text));
    const hasStrong = STRONG_COMMITMENT_PATTERNS.some((re) => re.test(text));
    const hasDesiredImp = session.answers.some(
      (a) => a.theme === 'Desired Improvements' && isSubstantive(a.answer, 15)
    );
    const hasModerate = MODERATE_INTEREST_PATTERNS.some((re) => re.test(text)) || hasDesiredImp;

    if (isNegative) {
      negativeSignalParticipants += 1;
    } else if (hasStrong) {
      strongCommitmentCount += 1;
      positiveSignalParticipants += 1;
    } else if (hasModerate) {
      moderateInterestCount += 1;
      positiveSignalParticipants += 1;
    }
  }

  const insightsInterestSignals = (
    insights?.sentimentBehavioralSummary?.genuineInterestSignals ??
    (insights as ScoringInsightsInput | null)?.genuineInterestSignals ??
    []
  ).filter(
    (s): s is string =>
      typeof s === 'string' &&
      isSubstantive(s, 10) &&
      !NEGATED_INTEREST_PATTERNS.some((re) => re.test(s))
  );

  // Credit up to 12 pts for commitment/willingness-to-pay signals (interviews + verified insights)
  const effectiveCommitmentSignals = Math.max(
    strongCommitmentCount,
    insightsInterestSignals.length > 0 ? Math.min(3, insightsInterestSignals.length) : 0
  );
  const commitmentPts = Math.min(12, Math.round(effectiveCommitmentSignals * 3.5));

  // Up to 4 pts for moderate urgency / desired improvements responses
  const moderatePts = Math.min(4, moderateInterestCount * 2);

  // Up to 4 pts for supported demand / pricing / signup experiments
  const supportedInterestTests = supportedValidations.filter(
    (v) =>
      (v.hasSubstantiveObs || v.hasSubstantiveRes) &&
      INTEREST_VALIDATION_KEYWORDS.test(v.combinedContext)
  );
  const interestExperimentPts = supportedInterestTests.length > 0 ? 4 : 0;

  let grossInterestScore = Math.min(20, commitmentPts + moderatePts + interestExperimentPts);

  if (negativeSignalParticipants > 0) {
    const totalSignals = positiveSignalParticipants + negativeSignalParticipants;
    const positiveRatio = totalSignals > 0 ? positiveSignalParticipants / totalSignals : 0;
    grossInterestScore = Math.round(grossInterestScore * positiveRatio);
    interestMissing.push(
      `${negativeSignalParticipants} participant(s) expressed skepticism, low priority, or reluctance to pay/switch.`
    );
  }

  const customerInterestScore = Math.min(20, Math.max(0, grossInterestScore));

  if (effectiveCommitmentSignals > 0) {
    interestSupporting.push(
      `Observed ${effectiveCommitmentSignals} direct customer commitment or willingness-to-pay signal(s).`
    );
  }
  if (moderateInterestCount > 0) {
    interestSupporting.push(
      `${moderateInterestCount} participant(s) articulated urgent needs or desired workflow improvements.`
    );
  }
  if (supportedInterestTests.length > 0) {
    interestSupporting.push(
      `${supportedInterestTests.length} demand or willingness-to-pay test(s) supported by evidence.`
    );
  }
  if (customerInterestScore < 8) {
    interestMissing.push(
      'Concrete commitment signals (pilot signups, waitlist opt-ins, pre-orders, or confirmed willingness to pay).'
    );
  }

  // =========================================================================
  // C. SOLUTION VALIDATION (0–20 points)
  // =========================================================================
  const solutionSupporting: string[] = [];
  const solutionMissing: string[] = [];

  const supportedSolutionTests = supportedValidations.filter(
    (v) =>
      (v.hasSubstantiveObs || v.hasSubstantiveRes) &&
      SOLUTION_VALIDATION_KEYWORDS.test(v.combinedContext)
  );
  const challengedSolutionTests = challengedValidations.filter(
    (v) =>
      (v.hasSubstantiveObs || v.hasSubstantiveRes) &&
      SOLUTION_VALIDATION_KEYWORDS.test(v.combinedContext)
  );
  const testingSolutionWithObs = testingValidations.filter(
    (v) => isSubstantive(v.observations, 20) && SOLUTION_VALIDATION_KEYWORDS.test(v.combinedContext)
  );

  let solutionExpPts = 0;
  if (supportedSolutionTests.length >= 2) {
    solutionExpPts = 11;
  } else if (supportedSolutionTests.length === 1) {
    solutionExpPts = 6;
  } else if (testingSolutionWithObs.length > 0) {
    solutionExpPts = Math.min(4, testingSolutionWithObs.length * 3);
  }

  // Interview solution / workflow / prototype feedback (up to 6 pts)
  let solutionFeedbackInterviews = 0;
  for (const session of qualityInterviews) {
    const hasSolutionFeedback =
      !NEGATED_INTEREST_PATTERNS.some((re) => re.test(session.combinedText)) &&
      (SOLUTION_VALIDATION_KEYWORDS.test(session.combinedText) ||
        session.answers.some((a) => a.theme === 'Desired Improvements'));
    if (hasSolutionFeedback) {
      solutionFeedbackInterviews += 1;
    }
  }
  const solutionInterviewPts = Math.min(6, solutionFeedbackInterviews * 2);

  // Canvas pilot/prototype evidence (up to 3 pts)
  const prototypeCanvasEvidence = canvasEvidenceItems.filter((ev) =>
    SOLUTION_VALIDATION_KEYWORDS.test(ev)
  );
  const solutionCanvasPts = prototypeCanvasEvidence.length > 0 ? 3 : 0;

  const solutionScore = Math.min(20, solutionExpPts + solutionInterviewPts + solutionCanvasPts);

  if (supportedSolutionTests.length > 0) {
    solutionSupporting.push(
      `${supportedSolutionTests.length} solution/pilot experiment(s) supported by recorded outcomes.`
    );
  } else if (testingSolutionWithObs.length > 0) {
    solutionSupporting.push(
      `${testingSolutionWithObs.length} active solution test(s) with early real-world observations.`
    );
  }
  if (solutionFeedbackInterviews > 0) {
    solutionSupporting.push(
      `${solutionFeedbackInterviews} interview(s) included workflow or solution improvement feedback.`
    );
  }
  if (prototypeCanvasEvidence.length > 0) {
    solutionSupporting.push('Canvas records prototype, pilot, or concierge workflow evidence.');
  }
  if (challengedSolutionTests.length > 0) {
    solutionMissing.push(
      `${challengedSolutionTests.length} solution assumption(s) were challenged — iterate solution design and re-test.`
    );
  }
  if (solutionScore < 10) {
    solutionMissing.push(
      'Prototype walkthroughs, concierge MVP trials, or pilot tests measuring real solution adoption.'
    );
  }

  // =========================================================================
  // D. MARKET & COMPETITOR RESEARCH (0–15 points)
  // =========================================================================
  const marketSupporting: string[] = [];
  const marketMissing: string[] = [];

  const seenCompetitorNames = new Set<string>();
  let totalCompetitorQuality = 0;
  let highQualityCompetitorCount = 0;
  let substantiveDiffCount = 0;

  for (const c of rawCompetitors) {
    const name = normalizeText(c.name);
    if (!name) continue;
    const key = name.toLowerCase();
    if (seenCompetitorNames.has(key)) continue;
    seenCompetitorNames.add(key);

    let q = 0;
    if (isSubstantive(c.productDescription, 15)) q += 0.25;
    if (isSubstantive(c.targetCustomers, 5)) q += 0.15;
    if (isSubstantive(c.pricingInfo, 2)) q += 0.15;
    if (isSubstantive(c.strengths, 10)) q += 0.15;
    if (isSubstantive(c.weaknesses, 10)) q += 0.15;
    if (isSubstantive(c.differentiation, 10)) {
      q += 0.15;
      substantiveDiffCount += 1;
    }

    if (q >= 0.65) {
      highQualityCompetitorCount += 1;
    }
    totalCompetitorQuality += q;
  }

  // Cap low-effort stubs so spamming empty names cannot exceed 1.5 quality units (~4 pts max -> cap stubs strictly at 2 pts)
  const stubCount = seenCompetitorNames.size - highQualityCompetitorCount;
  const effectiveQualityUnits =
    highQualityCompetitorCount > 0
      ? Math.min(3.5, totalCompetitorQuality)
      : Math.min(0.75, stubCount * 0.25);

  const competitorProfilePts = Math.min(8, Math.round(effectiveQualityUnits * 2.6));
  const diffPts = substantiveDiffCount >= 2 ? 3 : substantiveDiffCount === 1 ? 2 : 0;

  // Founder alternatives + audience + customer-confirmed alternative gaps (up to 4 pts)
  const hasFounderAlternatives =
    isSubstantive(idea.currentAlternatives, 15) ||
    isSubstantive(canvas?.existingAlternatives, 15);
  const hasTargetAudience = isSubstantive(idea.targetAudience, 8) || isSubstantive(canvas?.customerSegment, 8);
  const founderContextPts = hasFounderAlternatives && hasTargetAudience ? 1 : 0;

  const altInterviewsCount = qualityInterviews.filter((i) =>
    i.answers.some((a) => ['Current Alternatives', 'Previous Attempts'].includes(a.theme))
  ).length;
  const toolLimitationsCount = (
    insights?.sentimentBehavioralSummary?.toolLimitations ??
    insights?.sentimentBehavioralSummary?.repeatedWorkarounds ??
    []
  ).filter((s) => isSubstantive(s, 10)).length;

  const customerAltGapsPts =
    altInterviewsCount >= 3 || (altInterviewsCount >= 2 && toolLimitationsCount >= 2)
      ? 3
      : altInterviewsCount >= 1 || toolLimitationsCount >= 1
        ? 2
        : 0;

  const marketScore = Math.min(
    15,
    competitorProfilePts + diffPts + founderContextPts + customerAltGapsPts
  );

  if (highQualityCompetitorCount > 0) {
    marketSupporting.push(
      `${highQualityCompetitorCount} thoroughly researched competitor profile(s) with pricing, strengths, weaknesses, and differentiation.`
    );
  } else if (seenCompetitorNames.size > 0) {
    marketMissing.push(
      'Complete pricing, strengths, weaknesses, and differentiation fields for logged competitors.'
    );
  } else {
    marketMissing.push(
      'Structured competitor profiles comparing pricing, strengths, weaknesses, and differentiation.'
    );
  }

  if (customerAltGapsPts >= 2) {
    marketSupporting.push(
      `Customer interviews documented real-world experience with existing alternatives and workarounds.`
    );
  } else {
    marketMissing.push(
      'Interview responses explaining what customers currently use and where alternatives break down.'
    );
  }

  // =========================================================================
  // E. VALIDATION EXPERIMENTS (0–20 points)
  // =========================================================================
  const experimentSupporting: string[] = [];
  const experimentMissing: string[] = [];

  let completedExpPointsRaw = 0;
  for (const v of [...supportedValidations, ...challengedValidations]) {
    if (!v.hasSubstantiveObs && !v.hasSubstantiveRes) {
      // Marked completed without recording observations/results -> minimal 1 pt only
      completedExpPointsRaw += 1.0;
      continue;
    }
    let pts = 0;
    if (v.hasSubstantiveObs) pts += 2.5;
    if (v.hasSubstantiveRes) pts += 2.0;
    if (v.hasDesignAndHyp) pts += 1.0;
    completedExpPointsRaw += pts;
  }

  let testingExpPointsRaw = 0;
  for (const v of testingValidations) {
    if (isSubstantive(v.observations, 20)) {
      testingExpPointsRaw += 2.0;
    }
  }
  testingExpPointsRaw = Math.min(4, testingExpPointsRaw);

  const experimentScore = Math.min(20, Math.round(completedExpPointsRaw + testingExpPointsRaw));

  if (completedExperimentsWithResults.length > 0) {
    const supWithRes = supportedValidations.filter((v) => v.hasSubstantiveObs || v.hasSubstantiveRes).length;
    const chalWithRes = challengedValidations.filter((v) => v.hasSubstantiveObs || v.hasSubstantiveRes).length;
    const parts: string[] = [];
    if (supWithRes > 0) parts.push(`${supWithRes} supported`);
    if (chalWithRes > 0) parts.push(`${chalWithRes} challenged (valuable disconfirmation learning)`);
    experimentSupporting.push(
      `${completedExperimentsWithResults.length} completed validation experiment(s) with recorded observations/results (${parts.join(', ')}).`
    );
  } else {
    experimentMissing.push(
      'Completed validation experiments with documented observations and measured results (both supported and challenged outcomes count as learning).'
    );
  }

  if (testingExpPointsRaw > 0) {
    experimentSupporting.push(
      `Active experiment(s) currently in Testing with recorded field observations.`
    );
  }
  if (untestedValidations.length > 0) {
    experimentMissing.push(
      `${untestedValidations.length} assumption(s) remain "Not tested" (0 points until tested with observations).`
    );
  }

  // =========================================================================
  // TOTAL SCORE, BAND, CONFIDENCE, DRIVERS & EXPLANATIONS
  // =========================================================================
  const categories: ValidationScoreCategory[] = [
    {
      id: 'problemValidation',
      code: 'A',
      name: 'Problem Validation',
      description: 'Real customer evidence confirming pain frequency, severity, and cost.',
      score: problemScore,
      maxScore: 25,
      summary: `${problemScore}/25 — ${
        problemScore >= 18
          ? 'Strong multi-interview problem proof.'
          : problemScore >= 9
            ? 'Emerging problem signal; broaden customer sample.'
            : 'Little or no direct customer problem evidence yet.'
      }`,
      supportingEvidence: problemSupporting,
      missingEvidence: problemMissing,
      improvementTip:
        'Conduct structured discovery interviews across 5+ real users and record pain frequency, time/financial impact, and Canvas evidence.',
    },
    {
      id: 'customerInterest',
      code: 'B',
      name: 'Customer Interest',
      description: 'Genuine customer urgency, pilot signups, or willingness-to-pay signals.',
      score: customerInterestScore,
      maxScore: 20,
      summary: `${customerInterestScore}/20 — ${
        customerInterestScore >= 14
          ? 'Clear commitment or willingness-to-pay signals.'
          : customerInterestScore >= 6
            ? 'Some stated interest; verify with tangible commitments.'
            : negativeSignalParticipants > 0
              ? 'Interviewees expressed skepticism or low switching urgency.'
              : 'No direct customer demand or commitment signals recorded yet.'
      }`,
      supportingEvidence: interestSupporting,
      missingEvidence: interestMissing,
      improvementTip:
        'Ask interviewees for concrete commitments (pilot waitlist, pre-order, or time/budget test) rather than polite compliments.',
    },
    {
      id: 'solutionValidation',
      code: 'C',
      name: 'Solution Validation',
      description: 'Feedback and pilot tests proving the proposed solution works for users.',
      score: solutionScore,
      maxScore: 20,
      summary: `${solutionScore}/20 — ${
        solutionScore >= 14
          ? 'Solution tested in pilots/prototypes with supporting evidence.'
          : solutionScore >= 6
            ? 'Early workflow feedback or active pilot observations logged.'
            : 'Proposed solution has not yet been tested with real customers.'
      }`,
      supportingEvidence: solutionSupporting,
      missingEvidence: solutionMissing,
      improvementTip:
        'Run a concierge MVP, clickable prototype walkthrough, or small pilot experiment and log user behavior results.',
    },
    {
      id: 'marketCompetitorResearch',
      code: 'D',
      name: 'Market & Competitor Research',
      description: 'Quality competitor profiles, differentiation clarity, and confirmed alternative gaps.',
      score: marketScore,
      maxScore: 15,
      summary: `${marketScore}/15 — ${
        marketScore >= 11
          ? 'Thorough competitor landscape and alternative gap analysis.'
          : marketScore >= 6
            ? 'Partial competitor research; deepen differentiation or customer alternative interviews.'
            : 'Limited structured competitor research recorded.'
      }`,
      supportingEvidence: marketSupporting,
      missingEvidence: marketMissing,
      improvementTip:
        'Document 2–3 competitors completely (pricing, strengths, weaknesses, differentiation) and verify switching gaps in interviews.',
    },
    {
      id: 'validationExperiments',
      code: 'E',
      name: 'Validation Experiments',
      description: 'Completed assumption tests with recorded observations and measured outcomes.',
      score: experimentScore,
      maxScore: 20,
      summary: `${experimentScore}/20 — ${
        experimentScore >= 14
          ? 'Strong experimental rigor with documented outcomes.'
          : experimentScore >= 6
            ? 'Initial experiments logged; complete additional tests with measured results.'
            : 'No completed experiments with recorded observations/results yet.'
      }`,
      supportingEvidence: experimentSupporting,
      missingEvidence: experimentMissing,
      improvementTip:
        'Move "Not tested" assumptions into Testing, log direct observations and outcomes, and resolve status (Supported or Challenged).',
    },
  ];

  const totalScore = categories.reduce((sum, c) => sum + c.score, 0);
  const status = getValidationBand(totalScore);

  const isPreliminary =
    qualityInterviews.length < 3 || completedExperimentsWithResults.length === 0;

  let preliminaryReason: string | null = null;
  if (isPreliminary) {
    const reasons: string[] = [];
    if (qualityInterviews.length < 3) {
      reasons.push(`${qualityInterviews.length} quality completed interview(s) (< 3 minimum)`);
    }
    if (completedExperimentsWithResults.length === 0) {
      reasons.push('0 completed validation experiments with recorded results');
    }
    preliminaryReason = `Preliminary score: ${reasons.join(' and ')}.`;
  }

  let confidenceLevel: ConfidenceLevel = 'Low';
  if (
    qualityInterviews.length >= 6 &&
    completedExperimentsWithResults.length >= 3 &&
    uniqueSegmentsCount >= 2
  ) {
    confidenceLevel = 'High';
  } else if (qualityInterviews.length >= 3 && completedExperimentsWithResults.length >= 1) {
    confidenceLevel = 'Medium';
  }

  const positiveFactors = categories.flatMap((c) => c.supportingEvidence);
  if (positiveFactors.length === 0) {
    positiveFactors.push(
      'No customer interviews, field observations, or completed experiment outcomes have earned evidence points yet.'
    );
  }

  const limitingFactors: string[] = [];
  if (emptyOrPlannedInterviews > 0) {
    limitingFactors.push(
      `${emptyOrPlannedInterviews} interview(s) are Planned or have empty notes/answers (0 points until completed with real responses).`
    );
  }
  if (duplicateInterviewsSkipped > 0) {
    limitingFactors.push(
      `${duplicateInterviewsSkipped} duplicate interview submission(s) were excluded to prevent score inflation.`
    );
  }
  if (untestedValidations.length > 0) {
    limitingFactors.push(
      `${untestedValidations.length} assumption(s) remain "Not tested" and contribute 0 points.`
    );
  }
  if (challengedValidations.length > supportedValidations.length && challengedValidations.length > 0) {
    limitingFactors.push(
      `${challengedValidations.length} assumption(s) were challenged by evidence — while completed tests earn rigor points in Category E, problem/solution validation categories stay conservative until updated hypotheses are supported.`
    );
  }
  if (negativeSignalParticipants > 0) {
    limitingFactors.push(
      `${negativeSignalParticipants} interview participant(s) reported low urgency or hesitation to pay/switch, limiting Customer Interest.`
    );
  }
  const untickedNoResultCompleted = [...supportedValidations, ...challengedValidations].length - completedExperimentsWithResults.length;
  if (untickedNoResultCompleted > 0) {
    limitingFactors.push(
      `${untickedNoResultCompleted} resolved assumption(s) lack detailed Observations or Results (minimal credit awarded).`
    );
  }

  const missingEvidence = Array.from(
    new Set(categories.flatMap((c) => c.missingEvidence))
  );

  const recommendations = categories
    .filter((c) => c.score < Math.round(c.maxScore * 0.7))
    .sort((a, b) => a.score / a.maxScore - b.score / b.maxScore)
    .slice(0, 4)
    .map((c) => `${c.name} (${c.score}/${c.maxScore}): ${c.improvementTip}`);

  const methodologyRules = [
    'Problem Validation (25 pts): Credits completed interviews with real notes/answers, multiple segments, recurring pain frequency/cost, Canvas evidence, and supported problem experiments.',
    'Customer Interest (20 pts): Credits concrete commitment signals (waitlists, pilot signups, willingness to pay), urgent workflow needs, and supported demand tests; scales down if interviewees reject or express low priority.',
    'Solution Validation (20 pts): Credits prototype/MVP/concierge experiments with results, active pilot observations, and solution feedback interviews (founder solution descriptions alone score 0).',
    'Market & Competitor Research (15 pts): Credits thoroughly documented competitors (pricing, strengths, weaknesses, differentiation) and customer-confirmed gaps in existing alternatives (empty competitor stubs are capped).',
    'Validation Experiments (20 pts): Credits both Supported and Challenged assumptions when backed by real observations and results. Untested assumptions and AI-generated hypotheses score 0.',
  ];

  return {
    totalScore,
    maxScore: 100,
    status,
    confidenceLevel,
    isPreliminary,
    preliminaryReason,
    categories,
    positiveFactors,
    limitingFactors,
    missingEvidence,
    recommendations,
    methodologyRules,
    metrics: {
      qualityCompletedInterviews: qualityInterviews.length,
      emptyOrPlannedInterviews,
      uniqueSegments: uniqueSegmentsCount,
      supportedExperiments: supportedValidations.length,
      challengedExperiments: challengedValidations.length,
      untestedOrNoResultsExperiments:
        untestedValidations.length +
        testingValidations.length +
        untickedNoResultCompleted,
      qualityCompetitors: highQualityCompetitorCount,
      canvasEvidenceCount: canvasEvidenceItems.length,
    },
  };
}
