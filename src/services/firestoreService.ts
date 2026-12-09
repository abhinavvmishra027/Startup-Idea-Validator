import {
  Timestamp,
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
  type DocumentData,
  type QueryDocumentSnapshot,
} from 'firebase/firestore';
import {
  OperationType,
  auth as firebaseAuth,
  db,
  handleFirestoreError,
  type FirestoreErrorInfo,
} from '../firebase';
import type {
  ActivityLogItem,
  CompetitorEntry,
  IdeaAnalysis,
  InterviewInsightsReport,
  InterviewQuestion,
  InterviewSession,
  ProblemCanvas,
  StartupIdea,
  ValidationAuditEntry,
  ValidationItem,
  ValidationReportSnapshot,
  ValidatorDatabase,
} from '../types/validator';

// Volumetric bounds synchronized verbatim with firebase-blueprint.json & firestore.rules
function clampStr(value: string | undefined | null, maxLen: number, fallback = ''): string {
  const clean = (value ?? fallback).trim();
  return clean.length > maxLen ? clean.slice(0, maxLen) : clean;
}

function clampList(items: string[] | undefined, maxItems: number, maxItemLen = 600): string[] {
  if (!Array.isArray(items)) return [];
  return items
    .map((item) => clampStr(String(item), maxItemLen))
    .filter((item) => item.length > 0)
    .slice(0, maxItems);
}

function sanitizeId(raw: string): string {
  const safe = raw.replace(/[^a-zA-Z0-9_\-]/g, '-').slice(0, 128);
  return safe || `id-${Date.now().toString(36)}`;
}

function tsToIso(val: unknown, fallback?: string): string {
  if (val instanceof Timestamp) {
    return val.toDate().toISOString();
  }
  if (typeof val === 'string' && val.length > 0) {
    return val;
  }
  return fallback ?? new Date().toISOString();
}

export async function ensureUserProfileRemote(params: {
  uid: string;
  name: string;
  email: string;
}): Promise<{ activeIdeaId: string | null }> {
  const path = `users/${params.uid}`;
  const userRef = doc(db, 'users', params.uid);
  try {
    const snap = await getDoc(userRef);
    const safeName = clampStr(params.name, 120, 'Founder');
    const safeEmail = clampStr(params.email, 200, 'founder@example.com');

    if (!snap.exists()) {
      await setDoc(userRef, {
        ownerId: params.uid,
        name: safeName,
        email: safeEmail,
        role: 'Founder',
        activeIdeaId: null,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      return { activeIdeaId: null };
    }

    const data = snap.data() as DocumentData;
    if (safeName && data.name !== safeName) {
      try {
        await updateDoc(userRef, {
          name: safeName,
          updatedAt: serverTimestamp(),
        });
      } catch (updateErr) {
        // Legacy profile docs with older schemas must never block reading existing workspace records
        console.warn('Non-blocking user profile name sync skipped:', updateErr);
      }
    }
    return {
      activeIdeaId: typeof data.activeIdeaId === 'string' ? data.activeIdeaId : null,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function updateActiveIdeaIdRemote(uid: string, activeIdeaId: string | null): Promise<void> {
  const path = `users/${uid}`;
  try {
    await updateDoc(doc(db, 'users', uid), {
      activeIdeaId: activeIdeaId ? sanitizeId(activeIdeaId) : null,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export interface CollectionLoadFailure {
  collection: string;
  message: string;
}

export interface LoadWorkspaceOptions {
  knownActiveIdeaId?: string | null;
  onPartialError?: (failures: CollectionLoadFailure[]) => void;
}

function toTimestampMs(iso: string | undefined): number {
  if (!iso) return 0;
  const parsed = Date.parse(iso);
  return Number.isNaN(parsed) ? 0 : parsed;
}

function logSubcollectionError(subPath: string, error: unknown): string {
  const message = error instanceof Error ? error.message : String(error);
  const current = firebaseAuth.currentUser;
  const errInfo: FirestoreErrorInfo = {
    error: message,
    operationType: OperationType.LIST,
    path: subPath,
    authInfo: {
      userId: current?.uid,
      email: current?.email,
      emailVerified: current?.emailVerified,
      isAnonymous: current?.isAnonymous,
      tenantId: current?.tenantId,
      providerInfo:
        current?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  return message;
}

export async function loadUserWorkspaceRemote(
  uid: string,
  options?: LoadWorkspaceOptions
): Promise<ValidatorDatabase> {
  const base = `users/${uid}`;
  let savedActiveId: string | null = options?.knownActiveIdeaId ?? null;

  if (savedActiveId === null && options?.knownActiveIdeaId === undefined) {
    try {
      const profileSnap = await getDoc(doc(db, 'users', uid));
      if (profileSnap.exists() && typeof profileSnap.data().activeIdeaId === 'string') {
        savedActiveId = profileSnap.data().activeIdeaId as string;
      }
    } catch (profileErr) {
      console.warn('Unable to read user profile activeIdeaId; continuing subcollection load:', profileErr);
    }
  }

  const failures: CollectionLoadFailure[] = [];
  let firstError: unknown = null;

  const fetchSubcollection = async (
    sub: string,
    maxRows = 200
  ): Promise<QueryDocumentSnapshot<DocumentData>[]> => {
    const subPath = `${base}/${sub}`;
    try {
      // Single-field where('ownerId', '==', uid) satisfies firestore.rules allow list
      // without requiring composite indexes or omitting legacy docs missing updatedAt/createdAt.
      const q = query(collection(db, base, sub), where('ownerId', '==', uid), limit(maxRows));
      const snap = await getDocs(q);
      return snap.docs;
    } catch (error) {
      if (!firstError) {
        firstError = error;
      }
      const message = logSubcollectionError(subPath, error);
      failures.push({ collection: sub, message });
      return [];
    }
  };

  const [
    ideasDocs,
    analysesDocs,
    canvasesDocs,
    backupsDocs,
    competitorsDocs,
    questionsDocs,
    interviewsDocs,
    validationsDocs,
    reportsDocs,
    interviewInsightsDocs,
    validationAuditsDocs,
    activitiesDocs,
  ] = await Promise.all([
    fetchSubcollection('ideas', 200),
    fetchSubcollection('analyses', 200),
    fetchSubcollection('canvases', 200),
    fetchSubcollection('canvasBackups', 200),
    fetchSubcollection('competitors', 200),
    fetchSubcollection('interviewQuestions', 250),
    fetchSubcollection('interviewSessions', 200),
    fetchSubcollection('validations', 250),
    fetchSubcollection('reports', 100),
    fetchSubcollection('interviewInsights', 50),
    fetchSubcollection('validationAudits', 200),
    fetchSubcollection('activities', 150),
  ]);

  if (failures.length === 12 && firstError) {
    handleFirestoreError(firstError, OperationType.LIST, base);
  }

  if (failures.length > 0) {
    options?.onPartialError?.(failures);
  }

    const ideas: StartupIdea[] = ideasDocs
      .map((d) => {
        const x = d.data();
        return {
          id: String(x.id ?? d.id),
          name: String(x.name ?? ''),
          industry: String(x.industry ?? ''),
          problemDescription: String(x.problemDescription ?? ''),
          targetAudience: String(x.targetAudience ?? ''),
          proposedSolution: String(x.proposedSolution ?? ''),
          currentAlternatives: String(x.currentAlternatives ?? ''),
          whyImportant: String(x.whyImportant ?? ''),
          geographicMarket: String(x.geographicMarket ?? ''),
          createdAt: tsToIso(x.createdAt),
          updatedAt: tsToIso(x.updatedAt, tsToIso(x.createdAt)),
        };
      })
      .sort((a, b) => toTimestampMs(b.updatedAt) - toTimestampMs(a.updatedAt));

    const analyses: IdeaAnalysis[] = analysesDocs
      .map((d) => {
        const x = d.data();
        return {
          id: String(x.id ?? d.id),
          ideaId: String(x.ideaId ?? ''),
          engine: x.engine === 'gemini' ? ('gemini' as const) : ('demo' as const),
          generatedAt: String(x.generatedAt ?? tsToIso(x.createdAt)),
          problemClarity: String(x.problemClarity ?? ''),
          targetCustomerAnalysis: String(x.targetCustomerAnalysis ?? ''),
          customerPainPoints: Array.isArray(x.customerPainPoints) ? x.customerPainPoints : [],
          existingAlternativesAnalysis: String(x.existingAlternativesAnalysis ?? ''),
          proposedSolutionAssessment: String(x.proposedSolutionAssessment ?? ''),
          keyAssumptions: Array.isArray(x.keyAssumptions) ? x.keyAssumptions : [],
          potentialRisks: Array.isArray(x.potentialRisks) ? x.potentialRisks : [],
          missingInformation: Array.isArray(x.missingInformation) ? x.missingInformation : [],
          suggestedExperiments: Array.isArray(x.suggestedExperiments) ? x.suggestedExperiments : [],
        };
      })
      .sort((a, b) => toTimestampMs(b.generatedAt) - toTimestampMs(a.generatedAt));

    const toCanvas = (x: DocumentData, docId: string): ProblemCanvas => ({
      ideaId: String(x.ideaId ?? docId),
      customerSegment: String(x.customerSegment ?? ''),
      problemStatement: String(x.problemStatement ?? ''),
      existingAlternatives: String(x.existingAlternatives ?? ''),
      proposedSolution: String(x.proposedSolution ?? ''),
      keyAssumptions: Array.isArray(x.keyAssumptions) ? x.keyAssumptions : [],
      expectedOutcomes: Array.isArray(x.expectedOutcomes) ? x.expectedOutcomes : [],
      evidenceCollected: Array.isArray(x.evidenceCollected) ? x.evidenceCollected : [],
      unansweredQuestions: Array.isArray(x.unansweredQuestions) ? x.unansweredQuestions : [],
      updatedAt: tsToIso(x.updatedAt),
    });

    const canvases: Record<string, ProblemCanvas> = {};
    for (const d of canvasesDocs) {
      const c = toCanvas(d.data(), d.id);
      canvases[c.ideaId] = c;
    }

    const canvasBackups: Record<string, ProblemCanvas> = {};
    for (const d of backupsDocs) {
      const c = toCanvas(d.data(), d.id);
      canvasBackups[c.ideaId] = c;
    }

    const competitors: CompetitorEntry[] = competitorsDocs
      .map((d) => {
        const x = d.data();
        return {
          id: String(x.id ?? d.id),
          ideaId: String(x.ideaId ?? ''),
          name: String(x.name ?? ''),
          productDescription: String(x.productDescription ?? ''),
          targetCustomers: String(x.targetCustomers ?? ''),
          pricingInfo: String(x.pricingInfo ?? ''),
          strengths: String(x.strengths ?? ''),
          weaknesses: String(x.weaknesses ?? ''),
          differentiation: String(x.differentiation ?? ''),
          priceScore: Number(x.priceScore ?? 5),
          focusScore: Number(x.focusScore ?? 5),
          createdAt: tsToIso(x.createdAt),
        };
      })
      .sort((a, b) => toTimestampMs(b.createdAt) - toTimestampMs(a.createdAt));

    const questions: InterviewQuestion[] = questionsDocs
      .map((d) => {
        const x = d.data();
        return {
          id: String(x.id ?? d.id),
          ideaId: String(x.ideaId ?? ''),
          question: String(x.question ?? ''),
          theme: x.theme,
          createdAt: tsToIso(x.createdAt),
        };
      })
      .sort((a, b) => toTimestampMs(a.createdAt) - toTimestampMs(b.createdAt));

    const interviews: InterviewSession[] = interviewsDocs
      .map((d) => {
        const x = d.data();
        return {
          id: String(x.id ?? d.id),
          ideaId: String(x.ideaId ?? ''),
          participantLabel: String(x.participantLabel ?? ''),
          participantSegment: String(x.participantSegment ?? ''),
          scheduledDate: String(x.scheduledDate ?? ''),
          status: x.status === 'Completed' ? ('Completed' as const) : ('Planned' as const),
          notes: String(x.notes ?? ''),
          responses: (x.responses && typeof x.responses === 'object' ? x.responses : {}) as Record<
            string,
            string
          >,
          createdAt: tsToIso(x.createdAt),
          updatedAt: tsToIso(x.updatedAt, tsToIso(x.createdAt)),
        };
      })
      .sort((a, b) => toTimestampMs(b.updatedAt) - toTimestampMs(a.updatedAt));

    const validations: ValidationItem[] = validationsDocs
      .map((d) => {
        const x = d.data();
        return {
          id: String(x.id ?? d.id),
          ideaId: String(x.ideaId ?? ''),
          assumption: String(x.assumption ?? ''),
          hypothesis: String(x.hypothesis ?? ''),
          evidenceRequired: String(x.evidenceRequired ?? ''),
          experimentDesign: String(x.experimentDesign ?? ''),
          observations: String(x.observations ?? ''),
          results: String(x.results ?? ''),
          confidenceLevel: x.confidenceLevel ?? 'Low',
          nextActions: String(x.nextActions ?? ''),
          status: x.status ?? 'Not tested',
          updatedAt: tsToIso(x.updatedAt, tsToIso(x.createdAt)),
        };
      })
      .sort((a, b) => toTimestampMs(b.updatedAt) - toTimestampMs(a.updatedAt));

    const reports: ValidationReportSnapshot[] = reportsDocs
      .map((d) => {
        const x = d.data();
        return {
          id: String(x.id ?? d.id),
          ideaId: String(x.ideaId ?? ''),
          evidenceStrength: x.evidenceStrength ?? 'Early / Unverified',
          executiveSummary: String(x.executiveSummary ?? ''),
          keyFindings: Array.isArray(x.keyFindings) ? x.keyFindings : [],
          criticalGaps: Array.isArray(x.criticalGaps) ? x.criticalGaps : [],
          recommendedNextSteps: Array.isArray(x.recommendedNextSteps) ? x.recommendedNextSteps : [],
          generatedAt: String(x.generatedAt ?? tsToIso(x.createdAt)),
        };
      })
      .sort((a, b) => toTimestampMs(b.generatedAt) - toTimestampMs(a.generatedAt));

    const interviewInsights: InterviewInsightsReport[] = interviewInsightsDocs
      .map((d) => {
        const x = d.data();
        return {
          id: String(x.id ?? d.id),
          ideaId: String(x.ideaId ?? 'all'),
          ideaName: String(x.ideaName ?? 'Startup Idea'),
          scopeLabel: String(x.scopeLabel ?? ''),
          selectedInterviewIds: Array.isArray(x.selectedInterviewIds) ? x.selectedInterviewIds : [],
          filtersApplied: (x.filtersApplied ?? {
            ideaId: String(x.ideaId ?? 'all'),
            segment: 'all',
            dateFrom: '',
            dateTo: '',
          }) as InterviewInsightsReport['filtersApplied'],
          generatedAt: String(x.generatedAt ?? tsToIso(x.createdAt)),
          dataset: (x.dataset ?? {
            totalCompletedInterviews: 0,
            eligibleInterviewsAnalyzed: 0,
            excludedInterviews: 0,
            uniqueParticipantsAnalyzed: 0,
            segmentsRepresented: [],
            totalQuestionsCount: 0,
            answeredResponsesCount: 0,
            missingResponsesCount: 0,
            sampleSizeWarning: null,
          }) as InterviewInsightsReport['dataset'],
          analysisSummary: String(x.analysisSummary ?? ''),
          methodologyNote: String(x.methodologyNote ?? ''),
          evidenceItems: Array.isArray(x.evidenceItems) ? x.evidenceItems : [],
          recurringPainPoints: Array.isArray(x.recurringPainPoints) ? x.recurringPainPoints : [],
          participantComparisons: Array.isArray(x.participantComparisons)
            ? x.participantComparisons
            : [],
          segmentInsights: Array.isArray(x.segmentInsights) ? x.segmentInsights : [],
          problemBreakdown: (x.problemBreakdown ?? {
            shared: [],
            unique: [],
            segmentSpecific: [],
          }) as InterviewInsightsReport['problemBreakdown'],
          contradictions: Array.isArray(x.contradictions) ? x.contradictions : [],
          sentimentBehavioralSummary: (x.sentimentBehavioralSummary ?? {
            expressedFrustrations: [],
            repeatedWorkarounds: [],
            timeConsumingActivities: [],
            explicitFinancialImpacts: [],
            unmetNeeds: [],
            toolLimitations: [],
            genuineInterestSignals: [],
            methodologyCaveats: [],
          }) as InterviewInsightsReport['sentimentBehavioralSummary'],
          assumptionEvaluations: Array.isArray(x.assumptionEvaluations)
            ? x.assumptionEvaluations
            : [],
          unansweredQuestions: Array.isArray(x.unansweredQuestions) ? x.unansweredQuestions : [],
          recommendedNextSteps: Array.isArray(x.recommendedNextSteps) ? x.recommendedNextSteps : [],
          verificationReport: (x.verificationReport ?? {
            verifiedEvidenceCount: 0,
            droppedUnverifiedReferencesCount: 0,
            duplicateSubmissionsRemoved: 0,
          }) as InterviewInsightsReport['verificationReport'],
        };
      })
      .sort((a, b) => toTimestampMs(b.generatedAt) - toTimestampMs(a.generatedAt));

    const validationAudits: ValidationAuditEntry[] = validationAuditsDocs
      .map((d) => {
        const x = d.data();
        return {
          id: String(x.id ?? d.id),
          validationId: String(x.validationId ?? ''),
          ideaId: String(x.ideaId ?? ''),
          previousStatus: x.previousStatus ?? 'Not tested',
          newStatus: x.newStatus ?? 'Testing',
          recommendedByAi: x.recommendedByAi ?? null,
          confirmedBy: String(x.confirmedBy ?? 'Founder'),
          confirmedAt: String(x.confirmedAt ?? tsToIso(x.createdAt)),
          reason: String(x.reason ?? ''),
          supportingEvidenceIds: Array.isArray(x.supportingEvidenceIds)
            ? x.supportingEvidenceIds
            : [],
          contradictoryEvidenceIds: Array.isArray(x.contradictoryEvidenceIds)
            ? x.contradictoryEvidenceIds
            : [],
          insightReportId: typeof x.insightReportId === 'string' ? x.insightReportId : undefined,
        };
      })
      .sort((a, b) => toTimestampMs(b.confirmedAt) - toTimestampMs(a.confirmedAt));

    const activities: ActivityLogItem[] = activitiesDocs
      .map((d) => {
        const x = d.data();
        return {
          id: String(x.id ?? d.id),
          ideaId: typeof x.ideaId === 'string' ? x.ideaId : undefined,
          ideaName: typeof x.ideaName === 'string' ? x.ideaName : undefined,
          action: String(x.action ?? ''),
          module: String(x.module ?? ''),
          timestamp: tsToIso(x.createdAt),
        };
      })
      .sort((a, b) => toTimestampMs(b.timestamp) - toTimestampMs(a.timestamp))
      .slice(0, 40);

    const activeIdeaId =
      savedActiveId && ideas.some((i) => i.id === savedActiveId)
        ? savedActiveId
        : ideas[0]?.id ?? null;

    return {
      ideas,
      analyses,
      canvases,
      canvasBackups,
      competitors,
      questions,
      interviews,
      validations,
      reports,
      interviewInsights,
      validationAudits,
      activities,
      activeIdeaId,
    };
}

function stageActivityWrite(
  batch: ReturnType<typeof writeBatch>,
  uid: string,
  activity?: ActivityLogItem
) {
  if (!activity) return;
  const id = sanitizeId(activity.id);
  batch.set(doc(db, 'users', uid, 'activities', id), {
    id,
    ownerId: uid,
    ideaId: activity.ideaId ? sanitizeId(activity.ideaId) : null,
    ideaName: activity.ideaName ? clampStr(activity.ideaName, 160) : null,
    action: clampStr(activity.action, 300, 'Workspace update'),
    module: clampStr(activity.module, 80, 'Workspace'),
    createdAt: serverTimestamp(),
  });
}

function buildIdeaPayload(uid: string, idea: StartupIdea, isCreate: boolean) {
  const base = {
    id: sanitizeId(idea.id),
    ownerId: uid,
    name: clampStr(idea.name, 160, 'Untitled Idea'),
    industry: clampStr(idea.industry, 100, 'Other'),
    problemDescription: clampStr(idea.problemDescription, 1200, 'Problem description pending.'),
    targetAudience: clampStr(idea.targetAudience, 600, 'Target audience pending.'),
    proposedSolution: clampStr(idea.proposedSolution, 1200, 'Proposed solution pending.'),
    currentAlternatives: clampStr(idea.currentAlternatives, 800),
    whyImportant: clampStr(idea.whyImportant, 800),
    geographicMarket: clampStr(idea.geographicMarket, 200),
    updatedAt: serverTimestamp(),
  };
  return isCreate ? { ...base, createdAt: serverTimestamp() } : base;
}

function buildCanvasPayload(uid: string, canvas: ProblemCanvas) {
  return {
    ownerId: uid,
    ideaId: sanitizeId(canvas.ideaId),
    customerSegment: clampStr(canvas.customerSegment, 1200),
    problemStatement: clampStr(canvas.problemStatement, 1500),
    existingAlternatives: clampStr(canvas.existingAlternatives, 1200),
    proposedSolution: clampStr(canvas.proposedSolution, 1500),
    keyAssumptions: clampList(canvas.keyAssumptions, 30),
    expectedOutcomes: clampList(canvas.expectedOutcomes, 30),
    evidenceCollected: clampList(canvas.evidenceCollected, 50),
    unansweredQuestions: clampList(canvas.unansweredQuestions, 30),
    updatedAt: serverTimestamp(),
  };
}

export async function createIdeaRemote(
  uid: string,
  idea: StartupIdea,
  initialCanvas: ProblemCanvas,
  activity: ActivityLogItem
): Promise<void> {
  const ideaId = sanitizeId(idea.id);
  const path = `users/${uid}/ideas/${ideaId}`;
  try {
    const batch = writeBatch(db);
    batch.set(doc(db, 'users', uid, 'ideas', ideaId), buildIdeaPayload(uid, idea, true));
    batch.set(doc(db, 'users', uid, 'canvases', ideaId), buildCanvasPayload(uid, initialCanvas));
    batch.update(doc(db, 'users', uid), {
      activeIdeaId: ideaId,
      updatedAt: serverTimestamp(),
    });
    stageActivityWrite(batch, uid, activity);
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateIdeaRemote(
  uid: string,
  idea: StartupIdea,
  updatedCanvas: ProblemCanvas | null,
  activity: ActivityLogItem
): Promise<void> {
  const ideaId = sanitizeId(idea.id);
  const path = `users/${uid}/ideas/${ideaId}`;
  try {
    const batch = writeBatch(db);
    batch.update(doc(db, 'users', uid, 'ideas', ideaId), {
      name: clampStr(idea.name, 160, 'Untitled Idea'),
      industry: clampStr(idea.industry, 100, 'Other'),
      problemDescription: clampStr(idea.problemDescription, 1200, 'Problem description pending.'),
      targetAudience: clampStr(idea.targetAudience, 600, 'Target audience pending.'),
      proposedSolution: clampStr(idea.proposedSolution, 1200, 'Proposed solution pending.'),
      currentAlternatives: clampStr(idea.currentAlternatives, 800),
      whyImportant: clampStr(idea.whyImportant, 800),
      geographicMarket: clampStr(idea.geographicMarket, 200),
      updatedAt: serverTimestamp(),
    });
    if (updatedCanvas) {
      batch.set(
        doc(db, 'users', uid, 'canvases', ideaId),
        buildCanvasPayload(uid, updatedCanvas)
      );
    }
    stageActivityWrite(batch, uid, activity);
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteIdeaRemote(
  uid: string,
  ideaId: string,
  linked: {
    analysisIds: string[];
    competitorIds: string[];
    questionIds: string[];
    sessionIds: string[];
    validationIds: string[];
    reportIds: string[];
    insightIds: string[];
    auditIds: string[];
  },
  nextActiveIdeaId: string | null,
  activity: ActivityLogItem
): Promise<void> {
  const safeIdeaId = sanitizeId(ideaId);
  const path = `users/${uid}/ideas/${safeIdeaId}`;
  try {
    const refsToDelete = [
      doc(db, 'users', uid, 'ideas', safeIdeaId),
      doc(db, 'users', uid, 'canvases', safeIdeaId),
      doc(db, 'users', uid, 'canvasBackups', safeIdeaId),
      ...linked.analysisIds.map((id) => doc(db, 'users', uid, 'analyses', sanitizeId(id))),
      ...linked.competitorIds.map((id) => doc(db, 'users', uid, 'competitors', sanitizeId(id))),
      ...linked.questionIds.map((id) => doc(db, 'users', uid, 'interviewQuestions', sanitizeId(id))),
      ...linked.sessionIds.map((id) => doc(db, 'users', uid, 'interviewSessions', sanitizeId(id))),
      ...linked.validationIds.map((id) => doc(db, 'users', uid, 'validations', sanitizeId(id))),
      ...linked.reportIds.map((id) => doc(db, 'users', uid, 'reports', sanitizeId(id))),
      ...linked.insightIds.map((id) => doc(db, 'users', uid, 'interviewInsights', sanitizeId(id))),
      ...linked.auditIds.map((id) => doc(db, 'users', uid, 'validationAudits', sanitizeId(id))),
    ];

    for (let i = 0; i < refsToDelete.length; i += 400) {
      const chunk = refsToDelete.slice(i, i + 400);
      const batch = writeBatch(db);
      for (const ref of chunk) {
        batch.delete(ref);
      }
      if (i === 0) {
        batch.update(doc(db, 'users', uid), {
          activeIdeaId: nextActiveIdeaId ? sanitizeId(nextActiveIdeaId) : null,
          updatedAt: serverTimestamp(),
        });
        stageActivityWrite(batch, uid, activity);
      }
      await batch.commit();
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function saveAnalysisRemote(
  uid: string,
  analysis: IdeaAnalysis,
  activity: ActivityLogItem
): Promise<void> {
  const id = sanitizeId(analysis.id);
  const path = `users/${uid}/analyses/${id}`;
  try {
    const batch = writeBatch(db);
    batch.set(doc(db, 'users', uid, 'analyses', id), {
      id,
      ownerId: uid,
      ideaId: sanitizeId(analysis.ideaId),
      engine: analysis.engine === 'gemini' ? 'gemini' : 'demo',
      generatedAt: clampStr(analysis.generatedAt, 64, new Date().toISOString()),
      problemClarity: clampStr(analysis.problemClarity, 2500, 'Pending'),
      targetCustomerAnalysis: clampStr(analysis.targetCustomerAnalysis, 2500, 'Pending'),
      customerPainPoints: clampList(analysis.customerPainPoints, 15, 500),
      existingAlternativesAnalysis: clampStr(analysis.existingAlternativesAnalysis, 2500, 'Pending'),
      proposedSolutionAssessment: clampStr(analysis.proposedSolutionAssessment, 2500, 'Pending'),
      keyAssumptions: clampList(analysis.keyAssumptions, 20, 500),
      potentialRisks: clampList(analysis.potentialRisks, 20, 500),
      missingInformation: clampList(analysis.missingInformation, 20, 500),
      suggestedExperiments: (analysis.suggestedExperiments ?? []).slice(0, 10).map((e) => ({
        title: clampStr(e.title, 200),
        method: clampStr(e.method, 150),
        goal: clampStr(e.goal, 600),
      })),
      createdAt: serverTimestamp(),
    });
    stageActivityWrite(batch, uid, activity);
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function saveCanvasRemote(
  uid: string,
  canvas: ProblemCanvas,
  backupCanvas: ProblemCanvas | null,
  activity?: ActivityLogItem
): Promise<void> {
  const ideaId = sanitizeId(canvas.ideaId);
  const path = `users/${uid}/canvases/${ideaId}`;
  try {
    const canvasRef = doc(db, 'users', uid, 'canvases', ideaId);
    const existingSnap = await getDoc(canvasRef);
    const batch = writeBatch(db);
    const payload = buildCanvasPayload(uid, canvas);

    if (existingSnap.exists()) {
      batch.update(canvasRef, {
        customerSegment: payload.customerSegment,
        problemStatement: payload.problemStatement,
        existingAlternatives: payload.existingAlternatives,
        proposedSolution: payload.proposedSolution,
        keyAssumptions: payload.keyAssumptions,
        expectedOutcomes: payload.expectedOutcomes,
        evidenceCollected: payload.evidenceCollected,
        unansweredQuestions: payload.unansweredQuestions,
        updatedAt: serverTimestamp(),
      });
    } else {
      batch.set(canvasRef, payload);
    }

    if (backupCanvas) {
      batch.set(
        doc(db, 'users', uid, 'canvasBackups', ideaId),
        buildCanvasPayload(uid, backupCanvas)
      );
    }
    stageActivityWrite(batch, uid, activity);
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function addCompetitorRemote(
  uid: string,
  item: CompetitorEntry,
  activity: ActivityLogItem
): Promise<void> {
  const id = sanitizeId(item.id);
  const path = `users/${uid}/competitors/${id}`;
  try {
    const batch = writeBatch(db);
    batch.set(doc(db, 'users', uid, 'competitors', id), {
      id,
      ownerId: uid,
      ideaId: sanitizeId(item.ideaId),
      name: clampStr(item.name, 160, 'Competitor'),
      productDescription: clampStr(item.productDescription, 800, 'Alternative solution'),
      targetCustomers: clampStr(item.targetCustomers, 400),
      pricingInfo: clampStr(item.pricingInfo, 300),
      strengths: clampStr(item.strengths, 600),
      weaknesses: clampStr(item.weaknesses, 600),
      differentiation: clampStr(item.differentiation, 600),
      priceScore: Math.min(10, Math.max(1, Number(item.priceScore) || 5)),
      focusScore: Math.min(10, Math.max(1, Number(item.focusScore) || 5)),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    stageActivityWrite(batch, uid, activity);
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateCompetitorRemote(
  uid: string,
  id: string,
  updates: Partial<CompetitorEntry>
): Promise<void> {
  const safeId = sanitizeId(id);
  const path = `users/${uid}/competitors/${safeId}`;
  try {
    const payload: Record<string, unknown> = { updatedAt: serverTimestamp() };
    if (updates.name !== undefined) payload.name = clampStr(updates.name, 160, 'Competitor');
    if (updates.productDescription !== undefined)
      payload.productDescription = clampStr(updates.productDescription, 800, 'Alternative');
    if (updates.targetCustomers !== undefined)
      payload.targetCustomers = clampStr(updates.targetCustomers, 400);
    if (updates.pricingInfo !== undefined)
      payload.pricingInfo = clampStr(updates.pricingInfo, 300);
    if (updates.strengths !== undefined) payload.strengths = clampStr(updates.strengths, 600);
    if (updates.weaknesses !== undefined) payload.weaknesses = clampStr(updates.weaknesses, 600);
    if (updates.differentiation !== undefined)
      payload.differentiation = clampStr(updates.differentiation, 600);
    if (updates.priceScore !== undefined)
      payload.priceScore = Math.min(10, Math.max(1, Number(updates.priceScore) || 5));
    if (updates.focusScore !== undefined)
      payload.focusScore = Math.min(10, Math.max(1, Number(updates.focusScore) || 5));

    await updateDoc(doc(db, 'users', uid, 'competitors', safeId), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteCompetitorRemote(
  uid: string,
  id: string,
  activity?: ActivityLogItem
): Promise<void> {
  const safeId = sanitizeId(id);
  const path = `users/${uid}/competitors/${safeId}`;
  try {
    const batch = writeBatch(db);
    batch.delete(doc(db, 'users', uid, 'competitors', safeId));
    stageActivityWrite(batch, uid, activity);
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function addQuestionsRemote(
  uid: string,
  items: InterviewQuestion[],
  activity?: ActivityLogItem
): Promise<void> {
  if (items.length === 0) return;
  const path = `users/${uid}/interviewQuestions`;
  try {
    const batch = writeBatch(db);
    for (const q of items) {
      const id = sanitizeId(q.id);
      batch.set(doc(db, 'users', uid, 'interviewQuestions', id), {
        id,
        ownerId: uid,
        ideaId: sanitizeId(q.ideaId),
        question: clampStr(q.question, 600, 'Open question'),
        theme: q.theme,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    stageActivityWrite(batch, uid, activity);
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateQuestionRemote(
  uid: string,
  id: string,
  updates: Partial<Pick<InterviewQuestion, 'question' | 'theme'>>
): Promise<void> {
  const safeId = sanitizeId(id);
  const path = `users/${uid}/interviewQuestions/${safeId}`;
  try {
    const payload: Record<string, unknown> = { updatedAt: serverTimestamp() };
    if (updates.question !== undefined) payload.question = clampStr(updates.question, 600, 'Question');
    if (updates.theme !== undefined) payload.theme = updates.theme;
    await updateDoc(doc(db, 'users', uid, 'interviewQuestions', safeId), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteQuestionRemote(uid: string, id: string): Promise<void> {
  const safeId = sanitizeId(id);
  const path = `users/${uid}/interviewQuestions/${safeId}`;
  try {
    const batch = writeBatch(db);
    batch.delete(doc(db, 'users', uid, 'interviewQuestions', safeId));
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function addInterviewSessionRemote(
  uid: string,
  session: InterviewSession,
  activity: ActivityLogItem
): Promise<void> {
  const id = sanitizeId(session.id);
  const path = `users/${uid}/interviewSessions/${id}`;
  try {
    const batch = writeBatch(db);
    batch.set(doc(db, 'users', uid, 'interviewSessions', id), {
      id,
      ownerId: uid,
      ideaId: sanitizeId(session.ideaId),
      participantLabel: clampStr(session.participantLabel, 160, 'Participant'),
      participantSegment: clampStr(session.participantSegment, 300),
      scheduledDate: clampStr(session.scheduledDate, 40),
      status: session.status === 'Completed' ? 'Completed' : 'Planned',
      notes: clampStr(session.notes, 4000),
      responses: session.responses ?? {},
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    stageActivityWrite(batch, uid, activity);
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateInterviewSessionRemote(
  uid: string,
  id: string,
  updates: Partial<InterviewSession>,
  activity?: ActivityLogItem
): Promise<void> {
  const safeId = sanitizeId(id);
  const path = `users/${uid}/interviewSessions/${safeId}`;
  try {
    const batch = writeBatch(db);
    const payload: Record<string, unknown> = { updatedAt: serverTimestamp() };
    if (updates.participantLabel !== undefined)
      payload.participantLabel = clampStr(updates.participantLabel, 160, 'Participant');
    if (updates.participantSegment !== undefined)
      payload.participantSegment = clampStr(updates.participantSegment, 300);
    if (updates.scheduledDate !== undefined)
      payload.scheduledDate = clampStr(updates.scheduledDate, 40);
    if (updates.status !== undefined)
      payload.status = updates.status === 'Completed' ? 'Completed' : 'Planned';
    if (updates.notes !== undefined) payload.notes = clampStr(updates.notes, 4000);
    if (updates.responses !== undefined) {
      const entries = Object.entries(updates.responses).slice(0, 60);
      payload.responses = Object.fromEntries(
        entries.map(([k, v]) => [sanitizeId(k), clampStr(v, 1500)])
      );
    }
    batch.update(doc(db, 'users', uid, 'interviewSessions', safeId), payload);
    stageActivityWrite(batch, uid, activity);
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteInterviewSessionRemote(uid: string, id: string): Promise<void> {
  const safeId = sanitizeId(id);
  const path = `users/${uid}/interviewSessions/${safeId}`;
  try {
    const batch = writeBatch(db);
    batch.delete(doc(db, 'users', uid, 'interviewSessions', safeId));
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function addValidationItemRemote(
  uid: string,
  item: ValidationItem,
  activity: ActivityLogItem
): Promise<void> {
  const id = sanitizeId(item.id);
  const path = `users/${uid}/validations/${id}`;
  try {
    const batch = writeBatch(db);
    batch.set(doc(db, 'users', uid, 'validations', id), {
      id,
      ownerId: uid,
      ideaId: sanitizeId(item.ideaId),
      assumption: clampStr(item.assumption, 800, 'Assumption'),
      hypothesis: clampStr(item.hypothesis, 800, 'Hypothesis'),
      evidenceRequired: clampStr(item.evidenceRequired, 600),
      experimentDesign: clampStr(item.experimentDesign, 800),
      observations: clampStr(item.observations, 2000),
      results: clampStr(item.results, 1500),
      confidenceLevel: item.confidenceLevel ?? 'Low',
      nextActions: clampStr(item.nextActions, 600),
      status: item.status ?? 'Not tested',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    stageActivityWrite(batch, uid, activity);
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateValidationItemRemote(
  uid: string,
  id: string,
  updates: Partial<ValidationItem>,
  activity?: ActivityLogItem
): Promise<void> {
  const safeId = sanitizeId(id);
  const path = `users/${uid}/validations/${safeId}`;
  try {
    const batch = writeBatch(db);
    const payload: Record<string, unknown> = { updatedAt: serverTimestamp() };
    if (updates.assumption !== undefined)
      payload.assumption = clampStr(updates.assumption, 800, 'Assumption');
    if (updates.hypothesis !== undefined)
      payload.hypothesis = clampStr(updates.hypothesis, 800, 'Hypothesis');
    if (updates.evidenceRequired !== undefined)
      payload.evidenceRequired = clampStr(updates.evidenceRequired, 600);
    if (updates.experimentDesign !== undefined)
      payload.experimentDesign = clampStr(updates.experimentDesign, 800);
    if (updates.observations !== undefined)
      payload.observations = clampStr(updates.observations, 2000);
    if (updates.results !== undefined) payload.results = clampStr(updates.results, 1500);
    if (updates.confidenceLevel !== undefined) payload.confidenceLevel = updates.confidenceLevel;
    if (updates.nextActions !== undefined) payload.nextActions = clampStr(updates.nextActions, 600);
    if (updates.status !== undefined) payload.status = updates.status;

    batch.update(doc(db, 'users', uid, 'validations', safeId), payload);
    stageActivityWrite(batch, uid, activity);
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteValidationItemRemote(uid: string, id: string): Promise<void> {
  const safeId = sanitizeId(id);
  const path = `users/${uid}/validations/${safeId}`;
  try {
    const batch = writeBatch(db);
    batch.delete(doc(db, 'users', uid, 'validations', safeId));
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function saveReportRemote(
  uid: string,
  report: ValidationReportSnapshot,
  activity: ActivityLogItem
): Promise<void> {
  const id = sanitizeId(report.id);
  const path = `users/${uid}/reports/${id}`;
  try {
    const batch = writeBatch(db);
    batch.set(doc(db, 'users', uid, 'reports', id), {
      id,
      ownerId: uid,
      ideaId: sanitizeId(report.ideaId),
      evidenceStrength: report.evidenceStrength,
      executiveSummary: clampStr(report.executiveSummary, 2500, 'Report summary'),
      keyFindings: clampList(report.keyFindings, 15, 500),
      criticalGaps: clampList(report.criticalGaps, 15, 500),
      recommendedNextSteps: clampList(report.recommendedNextSteps, 15, 500),
      generatedAt: clampStr(report.generatedAt, 64, new Date().toISOString()),
      createdAt: serverTimestamp(),
    });
    stageActivityWrite(batch, uid, activity);
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function saveInterviewInsightsRemote(
  uid: string,
  report: InterviewInsightsReport,
  activity: ActivityLogItem
): Promise<void> {
  const id = sanitizeId(report.id);
  const path = `users/${uid}/interviewInsights/${id}`;
  try {
    const batch = writeBatch(db);
    batch.set(doc(db, 'users', uid, 'interviewInsights', id), {
      id,
      ownerId: uid,
      ideaId: report.ideaId === 'all' ? 'all' : sanitizeId(report.ideaId),
      ideaName: clampStr(report.ideaName, 200, 'All Startup Ideas'),
      scopeLabel: clampStr(report.scopeLabel, 250, 'Interview Insights'),
      selectedInterviewIds: clampList(report.selectedInterviewIds, 100, 128),
      filtersApplied: {
        ideaId: clampStr(report.filtersApplied?.ideaId, 128, 'all'),
        segment: clampStr(report.filtersApplied?.segment, 200, 'all'),
        dateFrom: clampStr(report.filtersApplied?.dateFrom, 40),
        dateTo: clampStr(report.filtersApplied?.dateTo, 40),
      },
      generatedAt: clampStr(report.generatedAt, 64, new Date().toISOString()),
      dataset: {
        totalCompletedInterviews: Number(report.dataset?.totalCompletedInterviews) || 0,
        eligibleInterviewsAnalyzed: Number(report.dataset?.eligibleInterviewsAnalyzed) || 0,
        excludedInterviews: Number(report.dataset?.excludedInterviews) || 0,
        uniqueParticipantsAnalyzed: Number(report.dataset?.uniqueParticipantsAnalyzed) || 0,
        segmentsRepresented: clampList(report.dataset?.segmentsRepresented, 30, 120),
        totalQuestionsCount: Number(report.dataset?.totalQuestionsCount) || 0,
        answeredResponsesCount: Number(report.dataset?.answeredResponsesCount) || 0,
        missingResponsesCount: Number(report.dataset?.missingResponsesCount) || 0,
        sampleSizeWarning: report.dataset?.sampleSizeWarning
          ? clampStr(report.dataset.sampleSizeWarning, 500)
          : null,
      },
      analysisSummary: clampStr(report.analysisSummary, 5000, 'Interview analysis completed.'),
      methodologyNote: clampStr(report.methodologyNote, 2000),
      evidenceItems: (report.evidenceItems ?? []).slice(0, 160),
      recurringPainPoints: (report.recurringPainPoints ?? []).slice(0, 30),
      participantComparisons: (report.participantComparisons ?? []).slice(0, 60),
      segmentInsights: (report.segmentInsights ?? []).slice(0, 25),
      problemBreakdown: {
        shared: (report.problemBreakdown?.shared ?? []).slice(0, 30),
        unique: (report.problemBreakdown?.unique ?? []).slice(0, 40),
        segmentSpecific: (report.problemBreakdown?.segmentSpecific ?? []).slice(0, 30),
      },
      contradictions: (report.contradictions ?? []).slice(0, 30),
      sentimentBehavioralSummary: {
        expressedFrustrations: clampList(
          report.sentimentBehavioralSummary?.expressedFrustrations,
          20,
          400
        ),
        repeatedWorkarounds: clampList(
          report.sentimentBehavioralSummary?.repeatedWorkarounds,
          20,
          400
        ),
        timeConsumingActivities: clampList(
          report.sentimentBehavioralSummary?.timeConsumingActivities,
          20,
          400
        ),
        explicitFinancialImpacts: clampList(
          report.sentimentBehavioralSummary?.explicitFinancialImpacts,
          20,
          400
        ),
        unmetNeeds: clampList(report.sentimentBehavioralSummary?.unmetNeeds, 20, 400),
        toolLimitations: clampList(report.sentimentBehavioralSummary?.toolLimitations, 20, 400),
        genuineInterestSignals: clampList(
          report.sentimentBehavioralSummary?.genuineInterestSignals,
          20,
          400
        ),
        methodologyCaveats: clampList(
          report.sentimentBehavioralSummary?.methodologyCaveats,
          10,
          400
        ),
      },
      assumptionEvaluations: (report.assumptionEvaluations ?? []).slice(0, 40),
      unansweredQuestions: clampList(report.unansweredQuestions, 30, 500),
      recommendedNextSteps: (report.recommendedNextSteps ?? []).slice(0, 20),
      verificationReport: {
        verifiedEvidenceCount: Number(report.verificationReport?.verifiedEvidenceCount) || 0,
        droppedUnverifiedReferencesCount:
          Number(report.verificationReport?.droppedUnverifiedReferencesCount) || 0,
        duplicateSubmissionsRemoved:
          Number(report.verificationReport?.duplicateSubmissionsRemoved) || 0,
      },
      createdAt: serverTimestamp(),
    });
    stageActivityWrite(batch, uid, activity);
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function deleteInterviewInsightsRemote(uid: string, id: string): Promise<void> {
  const safeId = sanitizeId(id);
  const path = `users/${uid}/interviewInsights/${safeId}`;
  try {
    const batch = writeBatch(db);
    batch.delete(doc(db, 'users', uid, 'interviewInsights', safeId));
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function confirmValidationStatusRemote(
  uid: string,
  validationId: string,
  updates: Partial<ValidationItem>,
  auditEntry: ValidationAuditEntry,
  activity: ActivityLogItem
): Promise<void> {
  const safeValId = sanitizeId(validationId);
  const safeAuditId = sanitizeId(auditEntry.id);
  const path = `users/${uid}/validations/${safeValId}`;
  try {
    const batch = writeBatch(db);
    const valPayload: Record<string, unknown> = {
      status: updates.status ?? auditEntry.newStatus,
      updatedAt: serverTimestamp(),
    };
    if (updates.observations !== undefined) {
      valPayload.observations = clampStr(updates.observations, 2000);
    }
    if (updates.results !== undefined) {
      valPayload.results = clampStr(updates.results, 1500);
    }
    if (updates.confidenceLevel !== undefined) {
      valPayload.confidenceLevel = updates.confidenceLevel;
    }
    batch.update(doc(db, 'users', uid, 'validations', safeValId), valPayload);

    const auditPayload: Record<string, unknown> = {
      id: safeAuditId,
      ownerId: uid,
      validationId: safeValId,
      ideaId: sanitizeId(auditEntry.ideaId),
      previousStatus: auditEntry.previousStatus,
      newStatus: auditEntry.newStatus,
      recommendedByAi: auditEntry.recommendedByAi ?? null,
      confirmedBy: clampStr(auditEntry.confirmedBy, 200, 'Founder'),
      confirmedAt: clampStr(auditEntry.confirmedAt, 64, new Date().toISOString()),
      reason: clampStr(auditEntry.reason, 1000),
      supportingEvidenceIds: clampList(auditEntry.supportingEvidenceIds, 50, 128),
      contradictoryEvidenceIds: clampList(auditEntry.contradictoryEvidenceIds, 50, 128),
      createdAt: serverTimestamp(),
    };
    if (auditEntry.insightReportId) {
      auditPayload.insightReportId = sanitizeId(auditEntry.insightReportId);
    }
    batch.set(doc(db, 'users', uid, 'validationAudits', safeAuditId), auditPayload);
    stageActivityWrite(batch, uid, activity);
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function clearWorkspaceRemote(uid: string): Promise<void> {
  const base = `users/${uid}`;
  const subcollections = [
    'ideas',
    'analyses',
    'canvases',
    'canvasBackups',
    'competitors',
    'interviewQuestions',
    'interviewSessions',
    'validations',
    'reports',
    'interviewInsights',
    'validationAudits',
    'activities',
  ];
  try {
    const snaps = await Promise.all(
      subcollections.map((sub) =>
        getDocs(query(collection(db, base, sub), where('ownerId', '==', uid), limit(300)))
      )
    );
    const refs = snaps.flatMap((s) => s.docs.map((d) => d.ref));
    for (let i = 0; i < refs.length; i += 400) {
      const batch = writeBatch(db);
      for (const ref of refs.slice(i, i + 400)) {
        batch.delete(ref);
      }
      if (i === 0) {
        batch.update(doc(db, 'users', uid), {
          activeIdeaId: null,
          updatedAt: serverTimestamp(),
        });
      }
      await batch.commit();
    }
    if (refs.length === 0) {
      await updateDoc(doc(db, 'users', uid), {
        activeIdeaId: null,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, base);
  }
}

export async function seedWorkspaceBatchRemote(
  uid: string,
  data: ValidatorDatabase
): Promise<void> {
  const base = `users/${uid}`;
  try {
    await clearWorkspaceRemote(uid);
    const ops: Array<{ ref: ReturnType<typeof doc>; payload: Record<string, unknown> }> = [];

    for (const idea of data.ideas) {
      const id = sanitizeId(idea.id);
      ops.push({
        ref: doc(db, base, 'ideas', id),
        payload: buildIdeaPayload(uid, idea, true),
      });
    }
    for (const canvas of Object.values(data.canvases)) {
      const id = sanitizeId(canvas.ideaId);
      ops.push({
        ref: doc(db, base, 'canvases', id),
        payload: buildCanvasPayload(uid, canvas),
      });
    }
    for (const a of data.analyses) {
      const id = sanitizeId(a.id);
      ops.push({
        ref: doc(db, base, 'analyses', id),
        payload: {
          id,
          ownerId: uid,
          ideaId: sanitizeId(a.ideaId),
          engine: a.engine === 'gemini' ? 'gemini' : 'demo',
          generatedAt: clampStr(a.generatedAt, 64, new Date().toISOString()),
          problemClarity: clampStr(a.problemClarity, 2500, 'Pending'),
          targetCustomerAnalysis: clampStr(a.targetCustomerAnalysis, 2500, 'Pending'),
          customerPainPoints: clampList(a.customerPainPoints, 15, 500),
          existingAlternativesAnalysis: clampStr(a.existingAlternativesAnalysis, 2500, 'Pending'),
          proposedSolutionAssessment: clampStr(a.proposedSolutionAssessment, 2500, 'Pending'),
          keyAssumptions: clampList(a.keyAssumptions, 20, 500),
          potentialRisks: clampList(a.potentialRisks, 20, 500),
          missingInformation: clampList(a.missingInformation, 20, 500),
          suggestedExperiments: (a.suggestedExperiments ?? []).slice(0, 10),
          createdAt: serverTimestamp(),
        },
      });
    }
    for (const c of data.competitors) {
      const id = sanitizeId(c.id);
      ops.push({
        ref: doc(db, base, 'competitors', id),
        payload: {
          id,
          ownerId: uid,
          ideaId: sanitizeId(c.ideaId),
          name: clampStr(c.name, 160, 'Competitor'),
          productDescription: clampStr(c.productDescription, 800, 'Alternative'),
          targetCustomers: clampStr(c.targetCustomers, 400),
          pricingInfo: clampStr(c.pricingInfo, 300),
          strengths: clampStr(c.strengths, 600),
          weaknesses: clampStr(c.weaknesses, 600),
          differentiation: clampStr(c.differentiation, 600),
          priceScore: Math.min(10, Math.max(1, Number(c.priceScore) || 5)),
          focusScore: Math.min(10, Math.max(1, Number(c.focusScore) || 5)),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        },
      });
    }
    for (const q of data.questions) {
      const id = sanitizeId(q.id);
      ops.push({
        ref: doc(db, base, 'interviewQuestions', id),
        payload: {
          id,
          ownerId: uid,
          ideaId: sanitizeId(q.ideaId),
          question: clampStr(q.question, 600, 'Question'),
          theme: q.theme,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        },
      });
    }
    for (const s of data.interviews) {
      const id = sanitizeId(s.id);
      ops.push({
        ref: doc(db, base, 'interviewSessions', id),
        payload: {
          id,
          ownerId: uid,
          ideaId: sanitizeId(s.ideaId),
          participantLabel: clampStr(s.participantLabel, 160, 'Participant'),
          participantSegment: clampStr(s.participantSegment, 300),
          scheduledDate: clampStr(s.scheduledDate, 40),
          status: s.status === 'Completed' ? 'Completed' : 'Planned',
          notes: clampStr(s.notes, 4000),
          responses: s.responses ?? {},
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        },
      });
    }
    for (const v of data.validations) {
      const id = sanitizeId(v.id);
      ops.push({
        ref: doc(db, base, 'validations', id),
        payload: {
          id,
          ownerId: uid,
          ideaId: sanitizeId(v.ideaId),
          assumption: clampStr(v.assumption, 800, 'Assumption'),
          hypothesis: clampStr(v.hypothesis, 800, 'Hypothesis'),
          evidenceRequired: clampStr(v.evidenceRequired, 600),
          experimentDesign: clampStr(v.experimentDesign, 800),
          observations: clampStr(v.observations, 2000),
          results: clampStr(v.results, 1500),
          confidenceLevel: v.confidenceLevel ?? 'Low',
          nextActions: clampStr(v.nextActions, 600),
          status: v.status ?? 'Not tested',
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        },
      });
    }

    for (let i = 0; i < ops.length; i += 400) {
      const batch = writeBatch(db);
      for (const op of ops.slice(i, i + 400)) {
        batch.set(op.ref, op.payload);
      }
      if (i === 0) {
        batch.update(doc(db, 'users', uid), {
          activeIdeaId: data.activeIdeaId ? sanitizeId(data.activeIdeaId) : data.ideas[0]?.id ?? null,
          updatedAt: serverTimestamp(),
        });
      }
      await batch.commit();
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, base);
  }
}
