import { onAuthStateChanged, signInWithPopup, signOut, type User } from 'firebase/auth';
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { DEMO_VALIDATOR_DATA } from '../data/sampleData';
import { auth as firebaseAuth, googleProvider } from '../firebase';
import {
  addCompetitorRemote,
  addInterviewSessionRemote,
  addQuestionsRemote,
  addValidationItemRemote,
  clearWorkspaceRemote,
  confirmValidationStatusRemote,
  createIdeaRemote,
  deleteCompetitorRemote,
  deleteIdeaRemote,
  deleteInterviewInsightsRemote,
  deleteInterviewSessionRemote,
  deleteQuestionRemote,
  deleteValidationItemRemote,
  ensureUserProfileRemote,
  loadUserWorkspaceRemote,
  saveAnalysisRemote,
  saveCanvasRemote,
  saveInterviewInsightsRemote,
  saveReportRemote,
  seedWorkspaceBatchRemote,
  updateActiveIdeaIdRemote,
  updateCompetitorRemote,
  updateIdeaRemote,
  updateInterviewSessionRemote,
  updateQuestionRemote,
  updateValidationItemRemote,
} from '../services/firestoreService';
import {
  createId,
  loadAuthState,
  loadDatabase,
  loadReportDetailsCache,
  saveAuthState,
  saveDatabase,
  saveReportDetailsEntry,
} from '../services/storageService';
import type {
  ActivityLogItem,
  AuthState,
  CompetitorEntry,
  ConfidenceLevel,
  IdeaAnalysis,
  InterviewInsightsReport,
  InterviewQuestion,
  InterviewSession,
  ProblemCanvas,
  StartupIdea,
  ValidationAuditEntry,
  ValidationItem,
  ValidationReportSnapshot,
  ValidationStatus,
  ValidatorDatabase,
} from '../types/validator';

export type ToastType = 'success' | 'error' | 'info';

export interface ToastItem {
  id: string;
  message: string;
  type: ToastType;
}

const EMPTY_DB: ValidatorDatabase = {
  ideas: [],
  analyses: [],
  canvases: {},
  canvasBackups: {},
  competitors: [],
  questions: [],
  interviews: [],
  validations: [],
  reports: [],
  interviewInsights: [],
  validationAudits: [],
  activities: [],
  activeIdeaId: null,
};

interface ValidatorContextValue {
  db: ValidatorDatabase;
  activeIdea: StartupIdea | null;
  auth: AuthState;
  authReady: boolean;
  isCloudMode: boolean;
  isCloudLoading: boolean;
  storageError: string | null;
  retryCloudSync: () => Promise<void>;
  toasts: ToastItem[];
  notify: (message: string, type?: ToastType) => void;
  dismissToast: (id: string) => void;
  getAuthHeaders: () => Promise<Record<string, string>>;

  // Auth
  signInWithGoogle: () => Promise<boolean>;
  loginWithEmail: (email: string) => void;
  signupWithEmail: (name: string, email: string) => void;
  enterDemoMode: () => void;
  logout: () => Promise<void>;

  // Active idea
  setActiveIdeaId: (id: string | null) => void;

  // Ideas CRUD
  createIdea: (
    input: Omit<StartupIdea, 'id' | 'createdAt' | 'updatedAt'>
  ) => StartupIdea;
  updateIdea: (
    id: string,
    updates: Partial<Omit<StartupIdea, 'id' | 'createdAt' | 'updatedAt'>>
  ) => void;
  deleteIdea: (id: string) => void;

  // Analyses
  saveAnalysis: (analysis: IdeaAnalysis) => void;

  // Canvas
  getCanvasForIdea: (idea: StartupIdea) => ProblemCanvas;
  updateCanvas: (ideaId: string, canvas: ProblemCanvas, snapshotBackup?: boolean) => void;
  restoreCanvasBackup: (ideaId: string) => boolean;

  // Competitors
  addCompetitor: (input: Omit<CompetitorEntry, 'id' | 'createdAt'>) => void;
  updateCompetitor: (
    id: string,
    updates: Partial<Omit<CompetitorEntry, 'id' | 'ideaId' | 'createdAt'>>
  ) => void;
  deleteCompetitor: (id: string) => void;

  // Interviews
  addQuestion: (input: Omit<InterviewQuestion, 'id' | 'createdAt'>) => void;
  addQuestionsBatch: (items: InterviewQuestion[]) => void;
  updateQuestion: (
    id: string,
    updates: Partial<Pick<InterviewQuestion, 'question' | 'theme'>>
  ) => void;
  deleteQuestion: (id: string) => void;

  addInterviewSession: (
    input: Omit<InterviewSession, 'id' | 'createdAt' | 'updatedAt'>
  ) => void;
  updateInterviewSession: (
    id: string,
    updates: Partial<Omit<InterviewSession, 'id' | 'ideaId' | 'createdAt'>>
  ) => void;
  deleteInterviewSession: (id: string) => void;

  // Validation Tracker
  addValidationItem: (
    input: Omit<ValidationItem, 'id' | 'updatedAt'>
  ) => void;
  updateValidationItem: (
    id: string,
    updates: Partial<Omit<ValidationItem, 'id' | 'ideaId'>>
  ) => void;
  confirmValidationStatusChange: (params: {
    validationId: string;
    newStatus: ValidationStatus;
    recommendedByAi: ValidationStatus | null;
    reason: string;
    supportingEvidenceIds?: string[];
    contradictoryEvidenceIds?: string[];
    insightReportId?: string;
    observations?: string;
    results?: string;
    confidenceLevel?: ConfidenceLevel;
  }) => void;
  deleteValidationItem: (id: string) => void;

  // Interview Insights
  saveInterviewInsightsReport: (report: InterviewInsightsReport) => void;
  deleteInterviewInsightsReport: (id: string) => void;

  // Reports
  saveReportSnapshot: (report: ValidationReportSnapshot) => void;

  // Workspace Data
  restoreDemoWorkspace: () => void;
  clearAllWorkspaceData: () => void;
  importWorkspaceData: (rawJson: string) => boolean;
}

const ValidatorContext = createContext<ValidatorContextValue | null>(null);

function makeActivity(
  db: ValidatorDatabase,
  module: string,
  action: string,
  ideaId?: string
): ActivityLogItem {
  const idea = ideaId ? db.ideas.find((i) => i.id === ideaId) : undefined;
  return {
    id: createId('act'),
    ideaId,
    ideaName: idea?.name,
    module,
    action,
    timestamp: new Date().toISOString(),
  };
}

export function ValidatorProvider({ children }: { children: ReactNode }) {
  const [db, setDb] = useState<ValidatorDatabase>(loadDatabase);
  const [auth, setAuth] = useState<AuthState>(loadAuthState);
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [isCloudLoading, setIsCloudLoading] = useState(false);
  const [storageError, setStorageError] = useState<string | null>(null);
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const dbRef = useRef<ValidatorDatabase>(db);
  dbRef.current = db;

  const canvasSyncTimers = useRef<Record<string, number>>({});
  const sessionSyncTimers = useRef<Record<string, number>>({});

  const isCloudMode = Boolean(firebaseUser);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const notify = useCallback(
    (message: string, type: ToastType = 'success') => {
      const id = createId('toast');
      setToasts((prev) => [...prev.slice(-3), { id, message, type }]);
      window.setTimeout(() => dismissToast(id), 3600);
    },
    [dismissToast]
  );

  const syncCloudWorkspace = useCallback(
    async (user: User, isActive: () => boolean = () => true) => {
      const displayName =
        user.displayName?.trim() || user.email?.split('@')[0] || 'Founder';
      const email = user.email?.trim() || 'founder@cloud.local';

      setIsCloudLoading(true);
      let knownActiveIdeaId: string | null | undefined = undefined;

      try {
        const profile = await ensureUserProfileRemote({
          uid: user.uid,
          name: displayName,
          email,
        });
        knownActiveIdeaId = profile.activeIdeaId;
      } catch (profileErr) {
        // Non-fatal: do not let user profile check/update block loading existing subcollections
        console.warn('User profile sync skipped during workspace load:', profileErr);
      }

      try {
        const partialFailures: string[] = [];
        const remoteDb = await loadUserWorkspaceRemote(user.uid, {
          knownActiveIdeaId,
          onPartialError: (failures) => {
            for (const f of failures) {
              partialFailures.push(f.collection);
            }
          },
        });
        if (isActive()) {
          const detailsCache = loadReportDetailsCache();
          const hydratedReports = (remoteDb.reports ?? []).map((r) =>
            r.detailedSections || !detailsCache[r.id]
              ? r
              : { ...r, detailedSections: detailsCache[r.id] }
          );
          setDb({ ...remoteDb, reports: hydratedReports });
          if (partialFailures.length > 0) {
            setStorageError(
              `Some Firestore collections could not sync (${partialFailures.join(', ')}). Other records loaded normally.`
            );
          } else {
            setStorageError(null);
          }
        }
      } catch (err) {
        console.error('Failed to load Firestore workspace:', err);
        if (isActive()) {
          const raw = err instanceof Error ? err.message : String(err);
          const isPerm =
            raw.toLowerCase().includes('permission') ||
            raw.toLowerCase().includes('insufficient');
          setStorageError(
            isPerm
              ? 'Firestore denied read access for this account. Verify your signed-in Google email is verified and matches the data owner.'
              : 'Unable to sync workspace with Firestore. Check your connection and retry.'
          );
        }
      } finally {
        if (isActive()) {
          setIsCloudLoading(false);
          setAuthReady(true);
        }
      }
    },
    []
  );

  const retryCloudSync = useCallback(async () => {
    const current = firebaseAuth.currentUser;
    if (!current) return;
    await syncCloudWorkspace(current);
  }, [syncCloudWorkspace]);

  // Subscribe to Firebase Auth state changes
  useEffect(() => {
    let active = true;
    const unsubscribe = onAuthStateChanged(firebaseAuth, async (user) => {
      if (!active) return;
      setFirebaseUser(user);

      if (user) {
        const displayName =
          user.displayName?.trim() || user.email?.split('@')[0] || 'Founder';
        const email = user.email?.trim() || 'founder@cloud.local';
        setAuth({
          isAuthenticated: true,
          isDemoMode: false,
          user: {
            name: displayName,
            email,
            role: 'Founder',
          },
        });
        await syncCloudWorkspace(user, () => active);
      } else {
        setIsCloudLoading(false);
        setAuthReady(true);
      }
    });

    return () => {
      active = false;
      unsubscribe();
    };
  }, [syncCloudWorkspace]);

  // Persist to LocalStorage only when NOT in Cloud Mode (Demo / local fallback)
  useEffect(() => {
    if (isCloudMode) return;
    const ok = saveDatabase(db);
    setStorageError(
      ok
        ? null
        : 'Unable to save to browser LocalStorage. Available storage may be full.'
    );
  }, [db, isCloudMode]);

  useEffect(() => {
    saveAuthState(auth);
  }, [auth]);

  const getAuthHeaders = useCallback(async (): Promise<Record<string, string>> => {
    const current = firebaseAuth.currentUser;
    if (!current) return {};
    try {
      const token = await current.getIdToken();
      return { Authorization: `Bearer ${token}` };
    } catch {
      return {};
    }
  }, []);

  const syncRemote = useCallback((task: () => Promise<void>) => {
    task().catch((err) => {
      console.error('Firestore sync error:', err);
      setStorageError('Cloud sync encountered an error. Check your network connection.');
      notify('Cloud sync failed. Please check your connection.', 'error');
    });
  }, [notify]);

  // Auth Actions
  const signInWithGoogle = useCallback(async (): Promise<boolean> => {
    try {
      await signInWithPopup(firebaseAuth, googleProvider);
      return true;
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Google Sign-In failed.';
      if (!msg.includes('popup-closed-by-user')) {
        notify(msg, 'error');
      }
      return false;
    }
  }, [notify]);

  const loginWithEmail = useCallback((email: string) => {
    const cleanEmail = email.trim();
    const displayName = cleanEmail.split('@')[0] || 'Founder';
    setAuth({
      isAuthenticated: true,
      isDemoMode: false,
      user: {
        name: displayName.charAt(0).toUpperCase() + displayName.slice(1),
        email: cleanEmail,
        role: 'Founder',
      },
    });
  }, []);

  const signupWithEmail = useCallback((name: string, email: string) => {
    setAuth({
      isAuthenticated: true,
      isDemoMode: false,
      user: {
        name: name.trim(),
        email: email.trim(),
        role: 'Founder',
      },
    });
  }, []);

  const enterDemoMode = useCallback(() => {
    setDb(loadDatabase());
    setAuth({
      isAuthenticated: true,
      isDemoMode: true,
      user: {
        name: 'Judge Demo Founder',
        email: 'demo@validator.local',
        role: 'Promptathon Evaluator',
      },
    });
  }, []);

  const logout = useCallback(async () => {
    if (firebaseAuth.currentUser) {
      await signOut(firebaseAuth);
      setDb(loadDatabase());
    }
    setAuth({ isAuthenticated: false, isDemoMode: false, user: null });
  }, []);

  const setActiveIdeaId = useCallback(
    (id: string | null) => {
      setDb((prev) => ({ ...prev, activeIdeaId: id }));
      const uid = firebaseAuth.currentUser?.uid;
      if (uid) {
        syncRemote(() => updateActiveIdeaIdRemote(uid, id));
      }
    },
    [syncRemote]
  );

  // Ideas CRUD
  const createIdea = useCallback(
    (input: Omit<StartupIdea, 'id' | 'createdAt' | 'updatedAt'>): StartupIdea => {
      const now = new Date().toISOString();
      const newIdea: StartupIdea = {
        ...input,
        id: createId('idea'),
        name: input.name.trim(),
        industry: input.industry.trim(),
        problemDescription: input.problemDescription.trim(),
        targetAudience: input.targetAudience.trim(),
        proposedSolution: input.proposedSolution.trim(),
        currentAlternatives: input.currentAlternatives.trim(),
        whyImportant: input.whyImportant.trim(),
        geographicMarket: input.geographicMarket.trim(),
        createdAt: now,
        updatedAt: now,
      };

      const initialCanvas: ProblemCanvas = {
        ideaId: newIdea.id,
        customerSegment: newIdea.targetAudience,
        problemStatement: newIdea.problemDescription,
        existingAlternatives: newIdea.currentAlternatives || 'Manual workarounds',
        proposedSolution: newIdea.proposedSolution,
        keyAssumptions: [],
        expectedOutcomes: [],
        evidenceCollected: [],
        unansweredQuestions: [],
        updatedAt: now,
      };

      const activity: ActivityLogItem = {
        id: createId('act'),
        ideaId: newIdea.id,
        ideaName: newIdea.name,
        module: 'Startup Idea Input',
        action: `Created startup idea "${newIdea.name}"`,
        timestamp: now,
      };

      setDb((prev) => ({
        ...prev,
        ideas: [newIdea, ...prev.ideas],
        canvases: {
          ...prev.canvases,
          [newIdea.id]: initialCanvas,
        },
        activities: [activity, ...prev.activities].slice(0, 40),
        activeIdeaId: newIdea.id,
      }));

      const uid = firebaseAuth.currentUser?.uid;
      if (uid) {
        syncRemote(() => createIdeaRemote(uid, newIdea, initialCanvas, activity));
      }

      return newIdea;
    },
    [syncRemote]
  );

  const updateIdea = useCallback(
    (
      id: string,
      updates: Partial<Omit<StartupIdea, 'id' | 'createdAt' | 'updatedAt'>>
    ) => {
      const now = new Date().toISOString();
      const current = dbRef.current;
      const target = current.ideas.find((i) => i.id === id);
      if (!target) return;

      const updatedIdea: StartupIdea = { ...target, ...updates, updatedAt: now };
      const existingCanvas = current.canvases[id];
      const updatedCanvas: ProblemCanvas | null = existingCanvas
        ? {
            ...existingCanvas,
            ...(updates.targetAudience !== undefined
              ? { customerSegment: updates.targetAudience }
              : {}),
            ...(updates.problemDescription !== undefined
              ? { problemStatement: updates.problemDescription }
              : {}),
            ...(updates.currentAlternatives !== undefined
              ? { existingAlternatives: updates.currentAlternatives }
              : {}),
            ...(updates.proposedSolution !== undefined
              ? { proposedSolution: updates.proposedSolution }
              : {}),
            updatedAt: now,
          }
        : null;

      const activity: ActivityLogItem = {
        id: createId('act'),
        ideaId: id,
        ideaName: updatedIdea.name,
        module: 'My Startup Ideas',
        action: `Updated details for "${updatedIdea.name}"`,
        timestamp: now,
      };

      setDb((prev) => ({
        ...prev,
        ideas: prev.ideas.map((idea) => (idea.id === id ? updatedIdea : idea)),
        canvases: updatedCanvas
          ? { ...prev.canvases, [id]: updatedCanvas }
          : prev.canvases,
        activities: [activity, ...prev.activities].slice(0, 40),
      }));

      const uid = firebaseAuth.currentUser?.uid;
      if (uid) {
        syncRemote(() => updateIdeaRemote(uid, updatedIdea, updatedCanvas, activity));
      }
    },
    [syncRemote]
  );

  const deleteIdea = useCallback(
    (id: string) => {
      const now = new Date().toISOString();
      const current = dbRef.current;
      const removed = current.ideas.find((i) => i.id === id);
      const remainingIdeas = current.ideas.filter((i) => i.id !== id);
      const nextActiveIdeaId =
        current.activeIdeaId === id ? remainingIdeas[0]?.id ?? null : current.activeIdeaId;

      const linked = {
        analysisIds: current.analyses.filter((a) => a.ideaId === id).map((a) => a.id),
        competitorIds: current.competitors.filter((c) => c.ideaId === id).map((c) => c.id),
        questionIds: current.questions.filter((q) => q.ideaId === id).map((q) => q.id),
        sessionIds: current.interviews.filter((s) => s.ideaId === id).map((s) => s.id),
        validationIds: current.validations.filter((v) => v.ideaId === id).map((v) => v.id),
        reportIds: (current.reports ?? []).filter((r) => r.ideaId === id).map((r) => r.id),
        insightIds: (current.interviewInsights ?? []).filter((r) => r.ideaId === id).map((r) => r.id),
        auditIds: (current.validationAudits ?? []).filter((a) => a.ideaId === id).map((a) => a.id),
      };

      const activity: ActivityLogItem = {
        id: createId('act'),
        module: 'My Startup Ideas',
        action: `Deleted "${removed?.name ?? 'startup idea'}" and linked records`,
        timestamp: now,
      };

      setDb((prev) => {
        const nextCanvases = { ...prev.canvases };
        delete nextCanvases[id];
        const nextBackups = { ...prev.canvasBackups };
        delete nextBackups[id];

        return {
          ...prev,
          ideas: prev.ideas.filter((i) => i.id !== id),
          analyses: prev.analyses.filter((a) => a.ideaId !== id),
          canvases: nextCanvases,
          canvasBackups: nextBackups,
          competitors: prev.competitors.filter((c) => c.ideaId !== id),
          questions: prev.questions.filter((q) => q.ideaId !== id),
          interviews: prev.interviews.filter((s) => s.ideaId !== id),
          validations: prev.validations.filter((v) => v.ideaId !== id),
          reports: (prev.reports ?? []).filter((r) => r.ideaId !== id),
          interviewInsights: (prev.interviewInsights ?? []).filter((r) => r.ideaId !== id),
          validationAudits: (prev.validationAudits ?? []).filter((a) => a.ideaId !== id),
          activities: [activity, ...prev.activities].slice(0, 40),
          activeIdeaId: nextActiveIdeaId,
        };
      });

      const uid = firebaseAuth.currentUser?.uid;
      if (uid) {
        syncRemote(() => deleteIdeaRemote(uid, id, linked, nextActiveIdeaId, activity));
      }
    },
    [syncRemote]
  );

  // Analyses
  const saveAnalysis = useCallback(
    (analysis: IdeaAnalysis) => {
      const activity = makeActivity(
        dbRef.current,
        'AI Idea Analysis',
        `Saved ${analysis.engine === 'gemini' ? 'Live Gemini AI' : 'Demo Engine'} analysis`,
        analysis.ideaId
      );

      setDb((prev) => ({
        ...prev,
        analyses: [analysis, ...prev.analyses.filter((a) => a.id !== analysis.id)],
        activities: [activity, ...prev.activities].slice(0, 40),
      }));

      const uid = firebaseAuth.currentUser?.uid;
      if (uid) {
        syncRemote(() => saveAnalysisRemote(uid, analysis, activity));
      }
    },
    [syncRemote]
  );

  // Canvas
  const getCanvasForIdea = useCallback(
    (idea: StartupIdea): ProblemCanvas => {
      const existing = db.canvases[idea.id];
      if (existing) return existing;
      return {
        ideaId: idea.id,
        customerSegment: idea.targetAudience,
        problemStatement: idea.problemDescription,
        existingAlternatives: idea.currentAlternatives || 'Manual workarounds',
        proposedSolution: idea.proposedSolution,
        keyAssumptions: [],
        expectedOutcomes: [],
        evidenceCollected: [],
        unansweredQuestions: [],
        updatedAt: idea.updatedAt,
      };
    },
    [db.canvases]
  );

  const updateCanvas = useCallback(
    (ideaId: string, canvas: ProblemCanvas, snapshotBackup = true) => {
      const now = new Date().toISOString();
      const previousCanvas = dbRef.current.canvases[ideaId] ?? null;
      const nextCanvas = { ...canvas, updatedAt: now };
      const backupToSave = snapshotBackup && previousCanvas ? previousCanvas : null;
      const activity = makeActivity(
        dbRef.current,
        'Problem Canvas',
        'Updated Problem Validation Canvas',
        ideaId
      );

      setDb((prev) => ({
        ...prev,
        canvases: {
          ...prev.canvases,
          [ideaId]: nextCanvas,
        },
        canvasBackups: backupToSave
          ? { ...prev.canvasBackups, [ideaId]: backupToSave }
          : prev.canvasBackups,
        activities: [activity, ...prev.activities].slice(0, 40),
      }));

      const uid = firebaseAuth.currentUser?.uid;
      if (uid) {
        if (canvasSyncTimers.current[ideaId]) {
          window.clearTimeout(canvasSyncTimers.current[ideaId]);
        }
        if (snapshotBackup) {
          syncRemote(() => saveCanvasRemote(uid, nextCanvas, backupToSave, activity));
        } else {
          canvasSyncTimers.current[ideaId] = window.setTimeout(() => {
            syncRemote(() => saveCanvasRemote(uid, nextCanvas, null, activity));
          }, 1200);
        }
      }
    },
    [syncRemote]
  );

  const restoreCanvasBackup = useCallback(
    (ideaId: string): boolean => {
      const backup = dbRef.current.canvasBackups[ideaId];
      if (!backup) return false;
      const restored = { ...backup, updatedAt: new Date().toISOString() };
      const activity = makeActivity(
        dbRef.current,
        'Problem Canvas',
        'Restored previous canvas snapshot',
        ideaId
      );

      setDb((prev) => ({
        ...prev,
        canvases: {
          ...prev.canvases,
          [ideaId]: restored,
        },
        activities: [activity, ...prev.activities].slice(0, 40),
      }));

      const uid = firebaseAuth.currentUser?.uid;
      if (uid) {
        syncRemote(() => saveCanvasRemote(uid, restored, null, activity));
      }
      return true;
    },
    [syncRemote]
  );

  // Competitors
  const addCompetitor = useCallback(
    (input: Omit<CompetitorEntry, 'id' | 'createdAt'>) => {
      const item: CompetitorEntry = {
        ...input,
        id: createId('comp'),
        createdAt: new Date().toISOString(),
      };
      const activity = makeActivity(
        dbRef.current,
        'Competitor Research',
        `Added competitor "${item.name}"`,
        item.ideaId
      );

      setDb((prev) => ({
        ...prev,
        competitors: [item, ...prev.competitors],
        activities: [activity, ...prev.activities].slice(0, 40),
      }));

      const uid = firebaseAuth.currentUser?.uid;
      if (uid) {
        syncRemote(() => addCompetitorRemote(uid, item, activity));
      }
    },
    [syncRemote]
  );

  const updateCompetitor = useCallback(
    (
      id: string,
      updates: Partial<Omit<CompetitorEntry, 'id' | 'ideaId' | 'createdAt'>>
    ) => {
      setDb((prev) => ({
        ...prev,
        competitors: prev.competitors.map((c) => (c.id === id ? { ...c, ...updates } : c)),
      }));
      const uid = firebaseAuth.currentUser?.uid;
      if (uid) {
        syncRemote(() => updateCompetitorRemote(uid, id, updates));
      }
    },
    [syncRemote]
  );

  const deleteCompetitor = useCallback(
    (id: string) => {
      const removed = dbRef.current.competitors.find((c) => c.id === id);
      const activity = removed
        ? makeActivity(
            dbRef.current,
            'Competitor Research',
            `Removed competitor "${removed.name}"`,
            removed.ideaId
          )
        : undefined;

      setDb((prev) => ({
        ...prev,
        competitors: prev.competitors.filter((c) => c.id !== id),
        activities: activity ? [activity, ...prev.activities].slice(0, 40) : prev.activities,
      }));

      const uid = firebaseAuth.currentUser?.uid;
      if (uid) {
        syncRemote(() => deleteCompetitorRemote(uid, id, activity));
      }
    },
    [syncRemote]
  );

  // Interview Questions & Sessions
  const addQuestion = useCallback(
    (input: Omit<InterviewQuestion, 'id' | 'createdAt'>) => {
      const q: InterviewQuestion = {
        ...input,
        id: createId('iq'),
        createdAt: new Date().toISOString(),
      };
      setDb((prev) => ({
        ...prev,
        questions: [...prev.questions, q],
      }));
      const uid = firebaseAuth.currentUser?.uid;
      if (uid) {
        syncRemote(() => addQuestionsRemote(uid, [q]));
      }
    },
    [syncRemote]
  );

  const addQuestionsBatch = useCallback(
    (items: InterviewQuestion[]) => {
      if (items.length === 0) return;
      const activity = makeActivity(
        dbRef.current,
        'Customer Interviews',
        `Generated ${items.length} unbiased interview questions`,
        items[0].ideaId
      );

      setDb((prev) => ({
        ...prev,
        questions: [...prev.questions, ...items],
        activities: [activity, ...prev.activities].slice(0, 40),
      }));

      const uid = firebaseAuth.currentUser?.uid;
      if (uid) {
        syncRemote(() => addQuestionsRemote(uid, items, activity));
      }
    },
    [syncRemote]
  );

  const updateQuestion = useCallback(
    (
      id: string,
      updates: Partial<Pick<InterviewQuestion, 'question' | 'theme'>>
    ) => {
      setDb((prev) => ({
        ...prev,
        questions: prev.questions.map((q) => (q.id === id ? { ...q, ...updates } : q)),
      }));
      const uid = firebaseAuth.currentUser?.uid;
      if (uid) {
        syncRemote(() => updateQuestionRemote(uid, id, updates));
      }
    },
    [syncRemote]
  );

  const deleteQuestion = useCallback(
    (id: string) => {
      setDb((prev) => ({
        ...prev,
        questions: prev.questions.filter((q) => q.id !== id),
      }));
      const uid = firebaseAuth.currentUser?.uid;
      if (uid) {
        syncRemote(() => deleteQuestionRemote(uid, id));
      }
    },
    [syncRemote]
  );

  const addInterviewSession = useCallback(
    (input: Omit<InterviewSession, 'id' | 'createdAt' | 'updatedAt'>) => {
      const now = new Date().toISOString();
      const session: InterviewSession = {
        ...input,
        id: createId('int'),
        createdAt: now,
        updatedAt: now,
      };
      const activity = makeActivity(
        dbRef.current,
        'Customer Interviews',
        `Added ${session.status.toLowerCase()} interview with ${session.participantLabel}`,
        session.ideaId
      );

      setDb((prev) => ({
        ...prev,
        interviews: [session, ...prev.interviews],
        activities: [activity, ...prev.activities].slice(0, 40),
      }));

      const uid = firebaseAuth.currentUser?.uid;
      if (uid) {
        syncRemote(() => addInterviewSessionRemote(uid, session, activity));
      }
    },
    [syncRemote]
  );

  const updateInterviewSession = useCallback(
    (
      id: string,
      updates: Partial<Omit<InterviewSession, 'id' | 'ideaId' | 'createdAt'>>
    ) => {
      const now = new Date().toISOString();
      const target = dbRef.current.interviews.find((s) => s.id === id);
      const activity =
        target && updates.status && updates.status !== target.status
          ? makeActivity(
              dbRef.current,
              'Customer Interviews',
              `Marked interview with ${target.participantLabel} as ${updates.status}`,
              target.ideaId
            )
          : undefined;

      const nextSession = target ? { ...target, ...updates, updatedAt: now } : null;

      setDb((prev) => ({
        ...prev,
        interviews: prev.interviews.map((s) =>
          s.id === id ? { ...s, ...updates, updatedAt: now } : s
        ),
        activities: activity ? [activity, ...prev.activities].slice(0, 40) : prev.activities,
      }));

      const uid = firebaseAuth.currentUser?.uid;
      if (uid && nextSession) {
        if (sessionSyncTimers.current[id]) {
          window.clearTimeout(sessionSyncTimers.current[id]);
        }
        if (updates.status !== undefined) {
          syncRemote(() =>
            updateInterviewSessionRemote(
              uid,
              id,
              {
                status: nextSession.status,
                notes: nextSession.notes,
                responses: nextSession.responses,
              },
              activity
            )
          );
        } else {
          // Debounce typing edits to notes/responses for Firestore quota efficiency
          sessionSyncTimers.current[id] = window.setTimeout(() => {
            const latest = dbRef.current.interviews.find((s) => s.id === id);
            if (!latest) return;
            syncRemote(() =>
              updateInterviewSessionRemote(uid, id, {
                notes: latest.notes,
                responses: latest.responses,
              })
            );
          }, 1200);
        }
      }
    },
    [syncRemote]
  );

  const deleteInterviewSession = useCallback(
    (id: string) => {
      setDb((prev) => ({
        ...prev,
        interviews: prev.interviews.filter((s) => s.id !== id),
      }));
      const uid = firebaseAuth.currentUser?.uid;
      if (uid) {
        syncRemote(() => deleteInterviewSessionRemote(uid, id));
      }
    },
    [syncRemote]
  );

  // Validation Tracker
  const addValidationItem = useCallback(
    (input: Omit<ValidationItem, 'id' | 'updatedAt'>) => {
      const now = new Date().toISOString();
      const item: ValidationItem = {
        ...input,
        id: createId('val'),
        updatedAt: now,
      };
      const activity = makeActivity(
        dbRef.current,
        'Validation Tracker',
        `Added assumption: "${item.assumption.slice(0, 50)}"`,
        item.ideaId
      );

      setDb((prev) => ({
        ...prev,
        validations: [item, ...prev.validations],
        activities: [activity, ...prev.activities].slice(0, 40),
      }));

      const uid = firebaseAuth.currentUser?.uid;
      if (uid) {
        syncRemote(() => addValidationItemRemote(uid, item, activity));
      }
    },
    [syncRemote]
  );

  const updateValidationItem = useCallback(
    (id: string, updates: Partial<Omit<ValidationItem, 'id' | 'ideaId'>>) => {
      const now = new Date().toISOString();
      const target = dbRef.current.validations.find((v) => v.id === id);
      const activity =
        target && updates.status && updates.status !== target.status
          ? makeActivity(
              dbRef.current,
              'Validation Tracker',
              `Updated assumption status to "${updates.status}"`,
              target.ideaId
            )
          : undefined;

      setDb((prev) => ({
        ...prev,
        validations: prev.validations.map((v) =>
          v.id === id ? { ...v, ...updates, updatedAt: now } : v
        ),
        activities: activity ? [activity, ...prev.activities].slice(0, 40) : prev.activities,
      }));

      const uid = firebaseAuth.currentUser?.uid;
      if (uid) {
        syncRemote(() => updateValidationItemRemote(uid, id, updates, activity));
      }
    },
    [syncRemote]
  );

  const deleteValidationItem = useCallback(
    (id: string) => {
      setDb((prev) => ({
        ...prev,
        validations: prev.validations.filter((v) => v.id !== id),
      }));
      const uid = firebaseAuth.currentUser?.uid;
      if (uid) {
        syncRemote(() => deleteValidationItemRemote(uid, id));
      }
    },
    [syncRemote]
  );

  const confirmValidationStatusChange = useCallback(
    (params: {
      validationId: string;
      newStatus: ValidationStatus;
      recommendedByAi: ValidationStatus | null;
      reason: string;
      supportingEvidenceIds?: string[];
      contradictoryEvidenceIds?: string[];
      insightReportId?: string;
      observations?: string;
      results?: string;
      confidenceLevel?: ConfidenceLevel;
    }) => {
      const now = new Date().toISOString();
      const target = dbRef.current.validations.find((v) => v.id === params.validationId);
      if (!target) return;

      const confirmer =
        auth.user?.name && auth.user?.email
          ? `${auth.user.name} (${auth.user.email})`
          : auth.user?.name || auth.user?.email || 'Founder';

      const auditEntry: ValidationAuditEntry = {
        id: createId('audit'),
        validationId: target.id,
        ideaId: target.ideaId,
        previousStatus: target.status,
        newStatus: params.newStatus,
        recommendedByAi: params.recommendedByAi,
        confirmedBy: confirmer,
        confirmedAt: now,
        reason: params.reason.trim(),
        supportingEvidenceIds: params.supportingEvidenceIds ?? [],
        contradictoryEvidenceIds: params.contradictoryEvidenceIds ?? [],
        insightReportId: params.insightReportId,
      };

      const updates: Partial<ValidationItem> = {
        status: params.newStatus,
        ...(params.observations !== undefined ? { observations: params.observations } : {}),
        ...(params.results !== undefined ? { results: params.results } : {}),
        ...(params.confidenceLevel !== undefined
          ? { confidenceLevel: params.confidenceLevel }
          : {}),
      };

      const activity = makeActivity(
        dbRef.current,
        'Validation Tracker',
        `Confirmed status change "${target.status}" -> "${params.newStatus}"`,
        target.ideaId
      );

      setDb((prev) => ({
        ...prev,
        validations: prev.validations.map((v) =>
          v.id === target.id ? { ...v, ...updates, updatedAt: now } : v
        ),
        validationAudits: [auditEntry, ...(prev.validationAudits ?? [])],
        activities: [activity, ...prev.activities].slice(0, 40),
      }));

      const uid = firebaseAuth.currentUser?.uid;
      if (uid) {
        syncRemote(() =>
          confirmValidationStatusRemote(uid, target.id, updates, auditEntry, activity)
        );
      }
    },
    [auth.user, syncRemote]
  );

  // Interview Insights Reports
  const saveInterviewInsightsReport = useCallback(
    (report: InterviewInsightsReport) => {
      const activity = makeActivity(
        dbRef.current,
        'AI Interview Insights',
        `Analyzed ${report.dataset.eligibleInterviewsAnalyzed} completed interview(s) for ${report.scopeLabel}`,
        report.ideaId === 'all' ? undefined : report.ideaId
      );

      setDb((prev) => ({
        ...prev,
        interviewInsights: [
          report,
          ...(prev.interviewInsights ?? []).filter((r) => r.id !== report.id),
        ],
        activities: [activity, ...prev.activities].slice(0, 40),
      }));

      const uid = firebaseAuth.currentUser?.uid;
      if (uid) {
        syncRemote(() => saveInterviewInsightsRemote(uid, report, activity));
      }
    },
    [syncRemote]
  );

  const deleteInterviewInsightsReport = useCallback(
    (id: string) => {
      setDb((prev) => ({
        ...prev,
        interviewInsights: (prev.interviewInsights ?? []).filter((r) => r.id !== id),
      }));
      const uid = firebaseAuth.currentUser?.uid;
      if (uid) {
        syncRemote(() => deleteInterviewInsightsRemote(uid, id));
      }
    },
    [syncRemote]
  );

  // Reports
  const saveReportSnapshot = useCallback(
    (report: ValidationReportSnapshot) => {
      const activity = makeActivity(
        dbRef.current,
        'Final Report',
        'Generated AI executive validation synthesis',
        report.ideaId
      );
      saveReportDetailsEntry(report.id, report.detailedSections);
      setDb((prev) => ({
        ...prev,
        reports: [report, ...(prev.reports ?? []).filter((r) => r.id !== report.id)],
        activities: [activity, ...prev.activities].slice(0, 40),
      }));

      const uid = firebaseAuth.currentUser?.uid;
      if (uid) {
        syncRemote(() => saveReportRemote(uid, report, activity));
      }
    },
    [syncRemote]
  );

  // Workspace controls
  const restoreDemoWorkspace = useCallback(() => {
    setDb({
      ...DEMO_VALIDATOR_DATA,
      reports: [],
      interviewInsights: [],
      validationAudits: [],
    });
    const uid = firebaseAuth.currentUser?.uid;
    if (uid) {
      syncRemote(() => seedWorkspaceBatchRemote(uid, DEMO_VALIDATOR_DATA));
    }
  }, [syncRemote]);

  const clearAllWorkspaceData = useCallback(() => {
    setDb(EMPTY_DB);
    const uid = firebaseAuth.currentUser?.uid;
    if (uid) {
      syncRemote(() => clearWorkspaceRemote(uid));
    }
  }, [syncRemote]);

  const importWorkspaceData = useCallback(
    (rawJson: string): boolean => {
      try {
        const parsed = JSON.parse(rawJson) as Partial<ValidatorDatabase>;
        if (!parsed || !Array.isArray(parsed.ideas)) {
          return false;
        }
        const nextDb: ValidatorDatabase = {
          ideas: parsed.ideas,
          analyses: Array.isArray(parsed.analyses) ? parsed.analyses : [],
          canvases: parsed.canvases ?? {},
          canvasBackups: parsed.canvasBackups ?? {},
          competitors: Array.isArray(parsed.competitors) ? parsed.competitors : [],
          questions: Array.isArray(parsed.questions) ? parsed.questions : [],
          interviews: Array.isArray(parsed.interviews) ? parsed.interviews : [],
          validations: Array.isArray(parsed.validations) ? parsed.validations : [],
          reports: Array.isArray(parsed.reports) ? parsed.reports : [],
          interviewInsights: Array.isArray(parsed.interviewInsights)
            ? parsed.interviewInsights
            : [],
          validationAudits: Array.isArray(parsed.validationAudits) ? parsed.validationAudits : [],
          activities: Array.isArray(parsed.activities) ? parsed.activities : [],
          activeIdeaId: parsed.activeIdeaId ?? parsed.ideas[0]?.id ?? null,
        };
        setDb(nextDb);

        const uid = firebaseAuth.currentUser?.uid;
        if (uid) {
          syncRemote(() => seedWorkspaceBatchRemote(uid, nextDb));
        }
        return true;
      } catch {
        return false;
      }
    },
    [syncRemote]
  );

  const activeIdea = useMemo(
    () => db.ideas.find((i) => i.id === db.activeIdeaId) ?? db.ideas[0] ?? null,
    [db.ideas, db.activeIdeaId]
  );

  const value: ValidatorContextValue = {
    db,
    activeIdea,
    auth,
    authReady,
    isCloudMode,
    isCloudLoading,
    storageError,
    retryCloudSync,
    toasts,
    notify,
    dismissToast,
    getAuthHeaders,
    signInWithGoogle,
    loginWithEmail,
    signupWithEmail,
    enterDemoMode,
    logout,
    setActiveIdeaId,
    createIdea,
    updateIdea,
    deleteIdea,
    saveAnalysis,
    getCanvasForIdea,
    updateCanvas,
    restoreCanvasBackup,
    addCompetitor,
    updateCompetitor,
    deleteCompetitor,
    addQuestion,
    addQuestionsBatch,
    updateQuestion,
    deleteQuestion,
    addInterviewSession,
    updateInterviewSession,
    deleteInterviewSession,
    addValidationItem,
    updateValidationItem,
    confirmValidationStatusChange,
    deleteValidationItem,
    saveInterviewInsightsReport,
    deleteInterviewInsightsReport,
    saveReportSnapshot,
    restoreDemoWorkspace,
    clearAllWorkspaceData,
    importWorkspaceData,
  };

  return (
    <ValidatorContext.Provider value={value}>{children}</ValidatorContext.Provider>
  );
}

export function useValidator() {
  const ctx = useContext(ValidatorContext);
  if (!ctx) {
    throw new Error('useValidator must be used inside ValidatorProvider');
  }
  return ctx;
}
