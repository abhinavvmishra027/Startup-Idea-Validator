import type {
  CompetitorEntry,
  FinalReportDetailedSections,
  IdeaAnalysis,
  InterviewInsightsReport,
  InterviewQuestion,
  InterviewSession,
  ProblemCanvas,
  StartupIdea,
  ValidationItem,
  ValidationReportSnapshot,
  ValidationScoreBand,
} from '../types/validator';
import { calculateValidationScore } from './validationScoring';

export function downloadTextFile(filename: string, content: string, mimeType = 'text/plain') {
  const blob = new Blob([content], { type: `${mimeType};charset=utf-8` });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export function buildCanvasMarkdown(idea: StartupIdea, canvas: ProblemCanvas): string {
  const formatList = (items: string[]) =>
    items.length > 0 ? items.map((item) => `- ${item}`).join('\n') : '- None recorded yet';

  return `# Problem Validation Canvas — ${idea.name}
Updated: ${new Date(canvas.updatedAt).toLocaleString()}

## Customer Segment
${canvas.customerSegment}

## Problem Statement
${canvas.problemStatement}

## Existing Alternatives
${canvas.existingAlternatives}

## Proposed Solution
${canvas.proposedSolution}

## Key Assumptions
${formatList(canvas.keyAssumptions)}

## Expected Outcomes
${formatList(canvas.expectedOutcomes)}

## Evidence Collected
${formatList(canvas.evidenceCollected)}

## Unanswered Questions
${formatList(canvas.unansweredQuestions)}
`;
}

export function buildAnalysisMarkdown(idea: StartupIdea, analysis: IdeaAnalysis): string {
  const bullets = (items: string[]) =>
    items.length > 0 ? items.map((i) => `- ${i}`).join('\n') : '- None';

  return `# Startup Idea Analysis — ${idea.name}
Engine: ${analysis.engine === 'gemini' ? 'Live Gemini AI (Hypotheses)' : 'Demo Analysis Engine (Hypotheses)'}
Generated: ${new Date(analysis.generatedAt).toLocaleString()}
Note: AI/Demo outputs represent hypotheses to test, NOT proof of market demand or product-market fit.

## 1. Problem Clarity
${analysis.problemClarity}

## 2. Target Customer Analysis
${analysis.targetCustomerAnalysis}

## 3. Customer Pain Points
${bullets(analysis.customerPainPoints)}

## 4. Existing Alternatives
${analysis.existingAlternativesAnalysis}

## 5. Proposed Solution Assessment
${analysis.proposedSolutionAssessment}

## 6. Key Assumptions
${bullets(analysis.keyAssumptions)}

## 7. Potential Risks
${bullets(analysis.potentialRisks)}

## 8. Missing Information
${bullets(analysis.missingInformation)}

## 9. Suggested Validation Experiments
${analysis.suggestedExperiments
  .map((e) => `- **${e.title}** (${e.method}): ${e.goal}`)
  .join('\n')}
`;
}

function extractTagged(items: string[], tagPrefix: string): string[] {
  const prefix = `[${tagPrefix}]`;
  return items
    .filter((line) => line.startsWith(prefix))
    .map((line) => line.slice(prefix.length).trim())
    .filter(Boolean);
}

export function computeBaselineVerdict(params: {
  completedInterviewsCount: number;
  supportedCount: number;
  challengedCount: number;
  validationsCount: number;
  canvasEvidenceCount: number;
}): {
  validationScore: number;
  status: ValidationScoreBand;
  confidenceLevel: 'Low' | 'Medium' | 'High';
  isPreliminary: boolean;
} {
  const {
    completedInterviewsCount,
    supportedCount,
    challengedCount,
    canvasEvidenceCount,
  } = params;

  const syntheticInterviews: InterviewSession[] = Array.from(
    { length: completedInterviewsCount },
    (_, i) => ({
      id: `syn-i-${i}`,
      ideaId: 'syn',
      participantLabel: `Participant ${i + 1}`,
      participantSegment: i % 2 === 0 ? 'Segment A' : 'Segment B',
      scheduledDate: '',
      status: 'Completed',
      notes: 'Substantive customer discovery interview notes recorded.',
      responses: {},
      createdAt: '',
      updatedAt: '',
    })
  );
  const syntheticValidations: ValidationItem[] = [
    ...Array.from({ length: supportedCount }, (_, i) => ({
      id: `syn-s-${i}`,
      ideaId: 'syn',
      assumption: `Supported assumption ${i + 1}`,
      hypothesis: 'Hypothesis statement',
      evidenceRequired: 'Observations',
      experimentDesign: 'Customer experiment',
      observations: 'Observed customer behavior in test.',
      results: 'Confirmed threshold in experiment.',
      confidenceLevel: 'Medium' as const,
      nextActions: '',
      status: 'Supported by evidence' as const,
      updatedAt: '',
    })),
    ...Array.from({ length: challengedCount }, (_, i) => ({
      id: `syn-c-${i}`,
      ideaId: 'syn',
      assumption: `Challenged assumption ${i + 1}`,
      hypothesis: 'Hypothesis statement',
      evidenceRequired: 'Observations',
      experimentDesign: 'Customer experiment',
      observations: 'Observed negative customer behavior in test.',
      results: 'Disproved threshold in experiment.',
      confidenceLevel: 'Medium' as const,
      nextActions: '',
      status: 'Challenged by evidence' as const,
      updatedAt: '',
    })),
  ];

  const breakdown = calculateValidationScore({
    interviews: syntheticInterviews,
    validations: syntheticValidations,
    canvas: {
      evidenceCollected: Array.from(
        { length: canvasEvidenceCount },
        (_, i) => `Field observation evidence item ${i + 1}`
      ),
    },
  });

  return {
    validationScore: breakdown.totalScore,
    status: breakdown.status,
    confidenceLevel: breakdown.confidenceLevel,
    isPreliminary: breakdown.isPreliminary,
  };
}

export function resolveFinalReportSections(params: {
  idea: StartupIdea;
  analysis?: IdeaAnalysis | null;
  canvas?: ProblemCanvas | null;
  competitors: CompetitorEntry[];
  questions?: InterviewQuestion[];
  interviews: InterviewSession[];
  validations: ValidationItem[];
  interviewInsights?: InterviewInsightsReport | null;
  reportSnapshot?: ValidationReportSnapshot | null;
}): FinalReportDetailedSections {
  const {
    idea,
    analysis,
    canvas,
    competitors,
    questions = [],
    interviews,
    validations,
    interviewInsights,
    reportSnapshot,
  } = params;

  const completedInterviews = interviews.filter((i) => i.status === 'Completed');
  const supported = validations.filter((v) => v.status === 'Supported by evidence');
  const challenged = validations.filter((v) => v.status === 'Challenged by evidence');
  const untested = validations.filter(
    (v) => v.status !== 'Supported by evidence' && v.status !== 'Challenged by evidence'
  );
  const canvasEvidence = canvas?.evidenceCollected ?? [];

  const scoreBreakdown = calculateValidationScore({
    idea,
    canvas,
    competitors,
    questions,
    interviews,
    validations,
    interviewInsights,
  });

  if (reportSnapshot?.detailedSections) {
    const ds = reportSnapshot.detailedSections;
    const savedScore = ds.verdict.validationScore;
    const scoreChangedNote =
      typeof savedScore === 'number' && savedScore !== scoreBreakdown.totalScore
        ? `Live evidence score updated from ${savedScore}/100 (at generation) to ${scoreBreakdown.totalScore}/100 (${scoreBreakdown.status}). `
        : '';

    return {
      ...ds,
      executiveSummary: {
        ...ds.executiveSummary,
        startupName: idea.name,
        problemBeingSolved: canvas?.problemStatement || idea.problemDescription,
        proposedSolution: canvas?.proposedSolution || idea.proposedSolution,
        targetCustomers: canvas?.customerSegment || idea.targetAudience,
      },
      validationTrackerAnalysis: {
        ...ds.validationTrackerAnalysis,
        validatedAssumptions:
          supported.length > 0
            ? supported.map((v) => `${v.assumption}${v.results ? ` — ${v.results}` : ''}`)
            : ds.validationTrackerAnalysis.validatedAssumptions,
        invalidatedAssumptions:
          challenged.length > 0
            ? challenged.map((v) => `${v.assumption}${v.results ? ` — ${v.results}` : ''}`)
            : ds.validationTrackerAnalysis.invalidatedAssumptions,
        untestedAssumptions:
          untested.length > 0
            ? untested.map((v) => `[${v.status}] ${v.assumption}`)
            : ds.validationTrackerAnalysis.untestedAssumptions,
      },
      verdict: {
        ...ds.verdict,
        validationScore: scoreBreakdown.totalScore,
        status: scoreBreakdown.status,
        confidenceLevel: scoreBreakdown.confidenceLevel,
        isPreliminary: scoreBreakdown.isPreliminary,
        verdictExplanation: `${scoreChangedNote}${ds.verdict.verdictExplanation}`,
        scoreBreakdown,
      },
    };
  }

  // Reconstruct structured sections deterministically from Firestore tagged snapshot arrays + real workspace records
  const keyFindings = reportSnapshot?.keyFindings ?? [];
  const criticalGaps = reportSnapshot?.criticalGaps ?? [];
  const nextStepsList = reportSnapshot?.recommendedNextSteps ?? [];

  const verdictLine = keyFindings.find((line) => line.startsWith('[Verdict |'));
  let parsedVerdictExplanation = '';
  if (verdictLine) {
    const closeIdx = verdictLine.indexOf(']');
    if (closeIdx !== -1) {
      parsedVerdictExplanation = verdictLine.slice(closeIdx + 1).trim();
    }
  }

  const problemDesc = canvas?.problemStatement || idea.problemDescription;
  const solutionDesc = canvas?.proposedSolution || idea.proposedSolution;
  const targetSegment = canvas?.customerSegment || idea.targetAudience;

  const insightsPainPoints =
    interviewInsights?.recurringPainPoints.map(
      (p) => `${p.title} (${p.participantCount}/${p.relevantParticipantsTotal} participants, ${p.percentage}%)`
    ) ?? [];
  const insightsInterest = interviewInsights?.sentimentBehavioralSummary?.genuineInterestSignals ?? [];
  const insightsFrustrations = interviewInsights?.sentimentBehavioralSummary?.expressedFrustrations ?? [];

  const supportingFromSnapshot = extractTagged(keyFindings, 'Supporting Evidence');
  const supportingCombined =
    supportingFromSnapshot.length > 0
      ? supportingFromSnapshot
      : scoreBreakdown.positiveFactors;

  const majorWeaknessesFromSnapshot = extractTagged(criticalGaps, 'Major Weakness');
  const fallbackGaps = criticalGaps.filter((g) => !g.startsWith('['));

  return {
    executiveSummary: {
      startupName: idea.name,
      startupIdea: `${idea.name} (${idea.industry}): ${solutionDesc}`,
      problemBeingSolved: problemDesc,
      proposedSolution: solutionDesc,
      targetCustomers: targetSegment,
      overallAssessment:
        reportSnapshot?.executiveSummary ||
        (completedInterviews.length === 0 && supported.length === 0
          ? `Workspace initialized for "${idea.name}", but 0 completed interviews and 0 validated assumptions are logged yet. Generate a Final Report after logging customer discovery interviews or validation experiments.`
          : `${completedInterviews.length} completed interview(s) and ${validations.length} tracked assumption(s) logged (${supported.length} supported, ${challenged.length} challenged). Generate a refreshed Final Report for full AI synthesis.`),
    },
    problemValidation: {
      problemDescription: problemDesc,
      customerPainPoints:
        analysis?.customerPainPoints && analysis.customerPainPoints.length > 0
          ? analysis.customerPainPoints
          : insightsPainPoints.length > 0
            ? insightsPainPoints
            : [idea.whyImportant || 'Pain points require customer interview validation.'],
      interviewEvidenceSummary:
        completedInterviews.length === 0 && canvasEvidence.length === 0
          ? ['No completed customer interviews or canvas evidence recorded yet.']
          : [
              ...canvasEvidence,
              ...completedInterviews
                .slice(0, 5)
                .map((s) => `${s.participantLabel}: ${s.notes || 'Completed interview logged.'}`),
            ],
      isProblemSignificant:
        extractTagged(keyFindings, 'Problem Validation')[0] ||
        (completedInterviews.length === 0
          ? 'Not yet verified — conduct customer interviews to measure problem frequency and severity.'
          : 'Based on logged interviews; review repeated pain points to verify urgency across segments.'),
      remainingAssumptions:
        untested.length > 0
          ? untested.map((u) => u.assumption)
          : canvas?.unansweredQuestions ?? analysis?.missingInformation ?? [],
    },
    solutionAnalysis: {
      proposedSolution: solutionDesc,
      howItSolvesProblem:
        extractTagged(keyFindings, 'Solution Analysis')[0] ||
        analysis?.proposedSolutionAssessment ||
        `Targets "${targetSegment}" by addressing "${problemDesc}".`,
      mainFeatures:
        canvas?.expectedOutcomes && canvas.expectedOutcomes.length > 0
          ? canvas.expectedOutcomes
          : ['Core workflow delivery (defined in proposed solution)'],
      benefits:
        extractTagged(keyFindings, 'Solution Benefit').length > 0
          ? extractTagged(keyFindings, 'Solution Benefit')
          : [idea.whyImportant || 'Intended time or cost reduction over current alternatives.'],
      limitations:
        extractTagged(criticalGaps, 'Solution Limitation').length > 0
          ? extractTagged(criticalGaps, 'Solution Limitation')
          : ['Solution usability and adoption friction have not yet been tested in a live pilot.'],
    },
    customerInterviewAnalysis: {
      commonPainPoints:
        insightsPainPoints.length > 0
          ? insightsPainPoints
          : completedInterviews.length === 0
            ? ['No completed interviews logged yet.']
            : ['Review individual interview responses below for recurring themes.'],
      repeatedPatterns:
        extractTagged(keyFindings, 'Interview Pattern').length > 0
          ? extractTagged(keyFindings, 'Interview Pattern')
          : completedInterviews.length === 0
            ? ['At least 2–3 completed interviews are needed to observe repeated patterns.']
            : [interviewInsights?.analysisSummary || 'Run AI Interview Insights or Generate Final Report to extract cross-participant patterns.'],
      positiveFeedback:
        insightsInterest.length > 0
          ? insightsInterest
          : completedInterviews.length === 0
            ? ['None recorded yet (0 completed interviews).']
            : ['No explicit positive interest signals tagged yet.'],
      negativeFeedback:
        insightsFrustrations.length > 0
          ? insightsFrustrations
          : completedInterviews.length === 0
            ? ['None recorded yet (0 completed interviews).']
            : ['No explicit objections or negative signals tagged yet.'],
      customerInterestLevel:
        extractTagged(keyFindings, 'Interest Level')[0] ||
        (completedInterviews.length === 0
          ? 'Unverified (0 completed interviews).'
          : `${completedInterviews.length} completed interview(s) logged — generate Final Report to evaluate overall interest signal.`),
    },
    validationTrackerAnalysis: {
      resultsAndObservationsSummary:
        extractTagged(keyFindings, 'Validation Tracker')[0] ||
        (validations.length === 0
          ? 'No experiments tracked yet in Validation Tracker.'
          : `${validations.length} assumption(s) tracked: ${supported.length} supported, ${challenged.length} challenged, ${untested.length} testing or untested.`),
      validatedAssumptions: supported.map(
        (v) => `${v.assumption}${v.results ? ` — ${v.results}` : ''}`
      ),
      invalidatedAssumptions: challenged.map(
        (v) => `${v.assumption}${v.results ? ` — ${v.results}` : ''}`
      ),
      untestedAssumptions: untested.map((v) => `[${v.status}] ${v.assumption}`),
    },
    competitorAnalysis: {
      comparisonSummary:
        extractTagged(keyFindings, 'Competitor Comparison')[0] ||
        (competitors.length === 0
          ? `No competitor entries logged yet. Founder-noted alternatives: ${idea.currentAlternatives || 'None listed'}.`
          : `${competitors.length} saved competitor(s) documented below.`),
      differentiationOpportunities:
        extractTagged(keyFindings, 'Differentiation').length > 0
          ? extractTagged(keyFindings, 'Differentiation')
          : competitors.map((c) => `${c.name}: ${c.differentiation || c.weaknesses}`).filter(Boolean),
    },
    marketOpportunity: {
      targetSegment,
      customerNeeds:
        insightsPainPoints.length > 0
          ? insightsPainPoints
          : analysis?.customerPainPoints ?? [idea.whyImportant || 'Needs require discovery verification.'],
      potentialOpportunity:
        extractTagged(keyFindings, 'Market Opportunity')[0] ||
        `AI analysis baseline: focus on ${targetSegment} in ${idea.geographicMarket || 'initial pilot geography'} and verify willingness to switch before estimating total market size.`,
      assumptionsAndLimitations:
        extractTagged(criticalGaps, 'Market Limitation').length > 0
          ? extractTagged(criticalGaps, 'Market Limitation')
          : ['Market demand and willingness to pay remain estimates until verified by customer commitments.'],
    },
    risksAndChallenges: {
      productRisks:
        extractTagged(criticalGaps, 'Product Risk').length > 0
          ? extractTagged(criticalGaps, 'Product Risk')
          : analysis?.potentialRisks?.slice(0, 2) ?? ['Core product usability and value delivery unverified.'],
      marketRisks:
        extractTagged(criticalGaps, 'Market Risk').length > 0
          ? extractTagged(criticalGaps, 'Market Risk')
          : ['Target market urgency and budget availability need confirmation.'],
      customerAdoptionRisks:
        extractTagged(criticalGaps, 'Adoption Risk').length > 0
          ? extractTagged(criticalGaps, 'Adoption Risk')
          : [`Switching inertia away from ${idea.currentAlternatives || 'existing workarounds'}.`],
      competitorRisks:
        extractTagged(criticalGaps, 'Competitor Risk').length > 0
          ? extractTagged(criticalGaps, 'Competitor Risk')
          : ['Incumbents or manual spreadsheets may be "good enough" for target users.'],
      technicalOperationalRisks:
        extractTagged(criticalGaps, 'Technical/Ops Risk').length > 0
          ? extractTagged(criticalGaps, 'Technical/Ops Risk')
          : fallbackGaps.length > 0
            ? fallbackGaps
            : ['Execution complexity before validating problem demand.'],
    },
    aiRecommendations: {
      whatToImprove: extractTagged(nextStepsList, 'Improve Product'),
      whatToTestNext:
        extractTagged(nextStepsList, 'Test Next').length > 0
          ? extractTagged(nextStepsList, 'Test Next')
          : untested.slice(0, 3).map((u) => u.nextActions || `Test: ${u.assumption}`),
      unverifiedAssumptions: untested.map((u) => u.assumption),
      howFeedbackImprovesProduct: extractTagged(nextStepsList, 'Feedback Integration'),
      founderPriorities:
        extractTagged(nextStepsList, 'Founder Priority').length > 0
          ? extractTagged(nextStepsList, 'Founder Priority')
          : nextStepsList.filter((s) => !s.startsWith('[')).slice(0, 3),
    },
    verdict: {
      validationScore: scoreBreakdown.totalScore,
      status: scoreBreakdown.status,
      supportingEvidence:
        supportingCombined.length > 0
          ? supportingCombined
          : scoreBreakdown.positiveFactors,
      majorWeaknesses:
        majorWeaknessesFromSnapshot.length > 0
          ? majorWeaknessesFromSnapshot
          : fallbackGaps.length > 0
            ? fallbackGaps
            : scoreBreakdown.missingEvidence,
      confidenceLevel: scoreBreakdown.confidenceLevel,
      isPreliminary: scoreBreakdown.isPreliminary,
      verdictExplanation:
        parsedVerdictExplanation ||
        (scoreBreakdown.isPreliminary
          ? `${scoreBreakdown.preliminaryReason ?? 'Preliminary score:'} Collect additional customer interviews and completed validation experiments to strengthen evidence confidence.`
          : 'Score reflects verified customer interviews, demand interest, solution validation, competitor research, and completed experiments.'),
      scoreBreakdown,
    },
    nextSteps: {
      immediate:
        extractTagged(nextStepsList, 'Immediate').length > 0
          ? extractTagged(nextStepsList, 'Immediate')
          : untested.slice(0, 2).map((u) => u.nextActions || `Run experiment for: ${u.assumption}`),
      shortTerm:
        extractTagged(nextStepsList, 'Short-Term').length > 0
          ? extractTagged(nextStepsList, 'Short-Term')
          : ['Complete remaining planned discovery interviews and review patterns in AI Interview Insights.'],
      longTerm:
        extractTagged(nextStepsList, 'Long-Term').length > 0
          ? extractTagged(nextStepsList, 'Long-Term')
          : ['Iterate MVP scope only after core problem and willingness-to-switch hypotheses are supported.'],
    },
  };
}

export function buildFinalReportMarkdown(params: {
  idea: StartupIdea;
  analysis?: IdeaAnalysis | null;
  canvas?: ProblemCanvas | null;
  competitors: CompetitorEntry[];
  questions: InterviewQuestion[];
  interviews: InterviewSession[];
  validations: ValidationItem[];
  interviewInsights?: InterviewInsightsReport | null;
  reportSnapshot?: ValidationReportSnapshot | null;
}): string {
  const {
    idea,
    analysis,
    canvas,
    competitors,
    questions,
    interviews,
    validations,
    interviewInsights,
    reportSnapshot,
  } = params;

  const sections = resolveFinalReportSections({
    idea,
    analysis,
    canvas,
    competitors,
    questions,
    interviews,
    validations,
    interviewInsights,
    reportSnapshot,
  });

  const completedInterviews = interviews.filter((i) => i.status === 'Completed');
  const plannedInterviews = interviews.filter((i) => i.status === 'Planned');
  const questionById = new Map(questions.map((q) => [q.id, q]));
  const bullets = (items: string[], emptyText = '- None recorded') =>
    items.length > 0 ? items.map((i) => `- ${i}`).join('\n') : emptyText;

  const interviewTranscriptsMd =
    completedInterviews.length === 0
      ? '_No completed customer interviews logged yet. Zero participant responses exist._'
      : completedInterviews
          .map((session, idx) => {
            const answeredPairs = Object.entries(session.responses ?? {})
              .filter(([, ans]) => Boolean(ans?.trim()))
              .map(([qId, ans]) => {
                const q = questionById.get(qId);
                return `  - **Q${q ? ` [${q.theme}]` : ''}:** ${q?.question || 'Interview Question'}\n    - **A:** ${ans.trim()}`;
              });
            return `#### ${idx + 1}. ${session.participantLabel} (${session.participantSegment || 'General'} · ${session.scheduledDate || 'No date'})\n- **Session Notes:** ${session.notes || 'None'}\n${answeredPairs.length > 0 ? answeredPairs.join('\n') : '  - _No per-question responses recorded._'}`;
          })
          .join('\n\n');

  const competitorsMd =
    competitors.length === 0
      ? `_No structured competitor entries logged yet. Founder-noted alternatives: ${idea.currentAlternatives || 'None specified'}._`
      : competitors
          .map(
            (c) =>
              `### ${c.name}\n- **Product / Service:** ${c.productDescription || 'N/A'}\n- **Target Customers:** ${c.targetCustomers || 'N/A'}\n- **Pricing:** ${c.pricingInfo || 'N/A'}\n- **Strengths:** ${c.strengths || 'N/A'}\n- **Weaknesses:** ${c.weaknesses || 'N/A'}\n- **Differentiation:** ${c.differentiation || 'N/A'}`
          )
          .join('\n\n');

  return `# Final Startup Validation Report — ${idea.name}
Generated: ${new Date(reportSnapshot?.generatedAt || Date.now()).toLocaleString()}
Industry: ${idea.industry} | Geographic Market: ${idea.geographicMarket || 'Not specified'}
Evidence Strength: ${reportSnapshot?.evidenceStrength || 'Early / Unverified'}

> **Evidence Provenance Notice:** This report separates **Founder Inputs**, **User-Collected Evidence** (real interviews & Validation Tracker), **AI Interview Insights**, and **AI Analysis / Estimates**. Never treat AI estimates as proof of market demand.

---

## A. Executive Summary [Founder Input + AI Synthesis]
- **Startup Name:** ${sections.executiveSummary.startupName}
- **Startup Idea:** ${sections.executiveSummary.startupIdea}
- **Problem Being Solved:** ${sections.executiveSummary.problemBeingSolved}
- **Proposed Solution:** ${sections.executiveSummary.proposedSolution}
- **Target Customers:** ${sections.executiveSummary.targetCustomers}
- **Overall Assessment:** ${sections.executiveSummary.overallAssessment}

## B. Problem Validation [Founder Input + User-Collected Evidence]
- **Problem Description:** ${sections.problemValidation.problemDescription}
- **Does the Problem Appear Significant?** ${sections.problemValidation.isProblemSignificant}

### Customer Pain Points
${bullets(sections.problemValidation.customerPainPoints)}

### Evidence Collected from Customer Interviews
${bullets(sections.problemValidation.interviewEvidenceSummary)}

### Remaining Assumptions That Need Validation
${bullets(sections.problemValidation.remainingAssumptions)}

## C. Solution Analysis [Founder Input + AI Analysis]
- **Proposed Solution:** ${sections.solutionAnalysis.proposedSolution}
- **How It Solves the Problem:** ${sections.solutionAnalysis.howItSolvesProblem}

### Main Features
${bullets(sections.solutionAnalysis.mainFeatures)}

### Benefits
${bullets(sections.solutionAnalysis.benefits)}

### Limitations
${bullets(sections.solutionAnalysis.limitations)}

## D. Customer Interview Analysis [User-Collected Evidence + AI Interview Insights]
- **Total Completed Interviews:** ${completedInterviews.length} (Planned: ${plannedInterviews.length} | Script Questions: ${questions.length})
- **Customer Interest Level:** ${sections.customerInterviewAnalysis.customerInterestLevel}

### Actual Saved Interview Questions & Participant Responses
${interviewTranscriptsMd}

### Common Pain Points
${bullets(sections.customerInterviewAnalysis.commonPainPoints)}

### Repeated Patterns
${bullets(sections.customerInterviewAnalysis.repeatedPatterns)}

### Positive Feedback
${bullets(sections.customerInterviewAnalysis.positiveFeedback)}

### Negative Feedback
${bullets(sections.customerInterviewAnalysis.negativeFeedback)}

## E. Validation Tracker Analysis [User-Collected Evidence]
- **Total Experiments / Assumptions:** ${validations.length}
- **Completed Tests (Supported + Challenged):** ${sections.validationTrackerAnalysis.validatedAssumptions.length + sections.validationTrackerAnalysis.invalidatedAssumptions.length} | **Pending / Untested:** ${sections.validationTrackerAnalysis.untestedAssumptions.length}
- **Results & Observations Summary:** ${sections.validationTrackerAnalysis.resultsAndObservationsSummary}

### Validated Assumptions
${bullets(sections.validationTrackerAnalysis.validatedAssumptions, '- None validated yet')}

### Invalidated / Challenged Assumptions
${bullets(sections.validationTrackerAnalysis.invalidatedAssumptions, '- None challenged yet')}

### Untested / In-Progress Assumptions
${bullets(sections.validationTrackerAnalysis.untestedAssumptions, '- None pending')}

## F. Competitor Analysis [User-Entered Research + AI Comparison]
${competitorsMd}

- **Comparison with Our Startup:** ${sections.competitorAnalysis.comparisonSummary}

### Differentiation Opportunities
${bullets(sections.competitorAnalysis.differentiationOpportunities)}

## G. Market Opportunity [Founder Input + AI Estimate]
- **Target Segment:** ${sections.marketOpportunity.targetSegment}
- **Potential Market Opportunity [AI Estimate]:** ${sections.marketOpportunity.potentialOpportunity}

### Customer Needs
${bullets(sections.marketOpportunity.customerNeeds)}

### Market Assumptions & Limitations
${bullets(sections.marketOpportunity.assumptionsAndLimitations)}

## H. Risks and Challenges [AI Analysis + Untested Assumptions]
### Product Risks
${bullets(sections.risksAndChallenges.productRisks)}

### Market Risks
${bullets(sections.risksAndChallenges.marketRisks)}

### Customer Adoption Risks
${bullets(sections.risksAndChallenges.customerAdoptionRisks)}

### Competitor Risks
${bullets(sections.risksAndChallenges.competitorRisks)}

### Technical or Operational Risks
${bullets(sections.risksAndChallenges.technicalOperationalRisks)}

## I. AI Recommendations [AI Analysis]
### What to Improve in the Product
${bullets(sections.aiRecommendations.whatToImprove)}

### What to Test Next
${bullets(sections.aiRecommendations.whatToTestNext)}

### Unverified Assumptions Remaining
${bullets(sections.aiRecommendations.unverifiedAssumptions)}

### How Customer Feedback Can Improve the Product
${bullets(sections.aiRecommendations.howFeedbackImprovesProduct)}

### Suggested Priorities for the Founder
${bullets(sections.aiRecommendations.founderPriorities)}

## J. Final Validation Verdict [Evidence-Calibrated Verdict]
- **Validation Score:** ${sections.verdict.validationScore} / 100
- **Validation Status:** ${sections.verdict.status}${sections.verdict.isPreliminary ? ' (Preliminary — Insufficient Evidence)' : ''}
- **Confidence Level:** ${sections.verdict.confidenceLevel}
- **Verdict Explanation:** ${sections.verdict.verdictExplanation}

${
  sections.verdict.scoreBreakdown
    ? `### Category Score Breakdown (Sum = ${sections.verdict.scoreBreakdown.totalScore} / 100)
${sections.verdict.scoreBreakdown.categories
  .map((c) => `- **${c.code}. ${c.name}:** ${c.score} / ${c.maxScore} — ${c.summary}`)
  .join('\n')}

### Evidence Missing to Raise Score
${bullets(sections.verdict.scoreBreakdown.missingEvidence)}
`
    : ''
}
### Key Supporting Evidence
${bullets(sections.verdict.supportingEvidence)}

### Major Weaknesses
${bullets(sections.verdict.majorWeaknesses)}

## K. Next Steps [Prioritized Action Plan]
### Immediate Actions
${bullets(sections.nextSteps.immediate)}

### Short-Term Validation Actions
${bullets(sections.nextSteps.shortTerm)}

### Long-Term Development Actions
${bullets(sections.nextSteps.longTerm)}
`;
}

export function buildInterviewInsightsMarkdown(report: InterviewInsightsReport): string {
  const bullets = (items: string[]) =>
    items.length > 0 ? items.map((i) => `- ${i}`).join('\n') : '- None recorded';

  const evidenceById = new Map(report.evidenceItems.map((e) => [e.evidenceId, e]));

  return `# AI Customer Interview Insights Report — ${report.ideaName}
Scope: ${report.scopeLabel}
Generated: ${new Date(report.generatedAt).toLocaleString()}

> Methodology & Integrity Notice: ${report.methodologyNote}

---

## 1. Dataset Summary & Coverage
- **Total Completed Interviews in Scope:** ${report.dataset.totalCompletedInterviews}
- **Eligible Interviews Analyzed:** ${report.dataset.eligibleInterviewsAnalyzed}
- **Excluded (Planned / Unselected / Empty):** ${report.dataset.excludedInterviews}
- **Unique Participants Analyzed:** ${report.dataset.uniqueParticipantsAnalyzed}
- **Customer Segments Represented:** ${report.dataset.segmentsRepresented.join(', ') || 'None'}
- **Questions Answered / Missing Responses:** ${report.dataset.answeredResponsesCount} answered · ${report.dataset.missingResponsesCount} missing
- **Verification Integrity:** ${report.verificationReport.verifiedEvidenceCount} verified evidence excerpts · ${report.verificationReport.droppedUnverifiedReferencesCount} unverified references filtered · ${report.verificationReport.duplicateSubmissionsRemoved} duplicate submissions skipped
${report.dataset.sampleSizeWarning ? `\n**Sample Size Warning:** ${report.dataset.sampleSizeWarning}\n` : ''}

## 2. Executive Summary [AI Synthesis]
${report.analysisSummary}

## 3. Recurring Pain Points
${
  report.recurringPainPoints.length === 0
    ? '_No recurring pain points detected from the current dataset._'
    : report.recurringPainPoints
        .map((p, idx) => {
          const quotes = p.supportingEvidenceIds
            .map((id) => evidenceById.get(id))
            .filter(Boolean)
            .map(
              (ev) =>
                `  - [${ev!.evidenceId}] **${ev!.participantLabel}** (${ev!.participantSegment}): "${ev!.supportingQuotation}"`
            )
            .join('\n');
          const contraQuotes = p.contradictoryEvidenceIds
            .map((id) => evidenceById.get(id))
            .filter(Boolean)
            .map(
              (ev) =>
                `  - [Contradicts] **${ev!.participantLabel}**: "${ev!.supportingQuotation}"`
            )
            .join('\n');
          return `### ${idx + 1}. ${p.title} (${p.participantCount}/${p.relevantParticipantsTotal} participants · ${p.percentage}% · Confidence: ${p.confidence})
- **Affected Segments:** ${p.affectedSegments.join(', ')}
- **Description:** ${p.description}
- **AI Interpretation:** ${p.aiInterpretation}
- **Supporting Quotations:**
${quotes || '  - None'}
${contraQuotes ? `- **Contradictory Statements:**\n${contraQuotes}` : ''}
- **Limitations:** ${p.limitations.join('; ') || 'None noted'}`;
        })
        .join('\n\n')
}

## 4. Participant Comparison Matrix
${
  report.participantComparisons.length === 0
    ? '_No participant comparisons available._'
    : report.participantComparisons
        .map(
          (row) =>
            `### ${row.participantLabel} (${row.customerSegment})
- **Date:** ${row.scheduledDate} | **Questions Answered:** ${row.questionsAnswered}/${row.totalQuestions}
- **Problems Experienced:** ${row.problemsExperienced.join('; ') || 'None noted'}
- **Existing Tools & Workarounds:** ${[...row.existingToolsUsed, ...row.currentWorkarounds].join('; ') || 'None noted'}
- **Adoption Willingness:** ${row.adoptionWillingness}`
        )
        .join('\n\n')
}

## 5. Contradictions & Divergent Feedback
${
  report.contradictions.length === 0
    ? '_No direct inter-participant contradictions flagged._'
    : report.contradictions
        .map(
          (c) =>
            `### ${c.topic}
- **${c.sideA.participantLabel}:** "${c.sideA.statement}" ([${c.sideA.evidenceId}])
- **${c.sideB.participantLabel}:** "${c.sideB.statement}" ([${c.sideB.evidenceId}])
- **Implication:** ${c.implication}`
        )
        .join('\n\n')
}

## 6. Assumption Evaluations (Requires Explicit Human Confirmation)
${
  report.assumptionEvaluations.length === 0
    ? '_No validation assumptions logged for this scope._'
    : report.assumptionEvaluations
        .map(
          (a) =>
            `### ${a.originalAssumption}
- **Original Hypothesis:** ${a.originalHypothesis}
- **Recommended Status (Unconfirmed):** ${a.recommendedStatus}
- **Evidence Breakdown:** ${a.supportingParticipants.length} supporting · ${a.contradictingParticipants.length} contradicting · ${a.insufficientEvidenceParticipants.length} insufficient (${a.supportPercentage}% support among relevant)
- **Reasoning:** ${a.reasoning}
- **Limitations:** ${a.limitations.join('; ') || 'None'}`
        )
        .join('\n\n')
}

## 7. Unanswered Questions & Knowledge Gaps
${bullets(report.unansweredQuestions)}

## 8. Recommended Next Experiments
${
  report.recommendedNextSteps.length === 0
    ? '- Conduct additional discovery interviews to fill missing gaps.'
    : report.recommendedNextSteps
        .map(
          (s) =>
            `### ${s.title} (${s.experimentType} · Target: ${s.targetSegment})\n${s.reason}\n${s.questionsToAsk
              .map((q) => `- Ask: ${q}`)
              .join('\n')}`
        )
        .join('\n\n')
}
`;
}

