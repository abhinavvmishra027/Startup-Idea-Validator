import { DEMO_VALIDATOR_DATA } from '../data/sampleData';
import type {
  AuthState,
  FinalReportDetailedSections,
  IdeaDraft,
  ValidatorDatabase,
} from '../types/validator';

const DB_KEY = 'siv_clay_database_v1';
const AUTH_KEY = 'siv_clay_auth_v1';
const DRAFT_KEY = 'siv_clay_idea_draft_v1';
const REPORT_DETAILS_KEY = 'siv_report_details_v1';

export function createId(prefix: string): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}-${crypto.randomUUID().slice(0, 8)}`;
  }
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
}

export function loadDatabase(): ValidatorDatabase {
  try {
    const raw = window.localStorage.getItem(DB_KEY);
    if (!raw) {
      return DEMO_VALIDATOR_DATA;
    }
    const parsed = JSON.parse(raw) as Partial<ValidatorDatabase>;
    if (!parsed || !Array.isArray(parsed.ideas)) {
      return DEMO_VALIDATOR_DATA;
    }
    const detailsCache = loadReportDetailsCache();
    const rawReports = Array.isArray(parsed.reports) ? parsed.reports : [];
    const reports = rawReports.map((r) =>
      r.detailedSections || !detailsCache[r.id]
        ? r
        : { ...r, detailedSections: detailsCache[r.id] }
    );
    return {
      ideas: parsed.ideas,
      analyses: Array.isArray(parsed.analyses) ? parsed.analyses : [],
      canvases: parsed.canvases && typeof parsed.canvases === 'object' ? parsed.canvases : {},
      canvasBackups:
        parsed.canvasBackups && typeof parsed.canvasBackups === 'object'
          ? parsed.canvasBackups
          : {},
      competitors: Array.isArray(parsed.competitors) ? parsed.competitors : [],
      questions: Array.isArray(parsed.questions) ? parsed.questions : [],
      interviews: Array.isArray(parsed.interviews) ? parsed.interviews : [],
      validations: Array.isArray(parsed.validations) ? parsed.validations : [],
      reports,
      interviewInsights: Array.isArray(parsed.interviewInsights)
        ? parsed.interviewInsights
        : [],
      validationAudits: Array.isArray(parsed.validationAudits)
        ? parsed.validationAudits
        : [],
      activities: Array.isArray(parsed.activities) ? parsed.activities : [],
      activeIdeaId:
        parsed.activeIdeaId && parsed.ideas.some((i) => i.id === parsed.activeIdeaId)
          ? parsed.activeIdeaId
          : parsed.ideas[0]?.id ?? null,
    };
  } catch {
    return DEMO_VALIDATOR_DATA;
  }
}

export function saveDatabase(db: ValidatorDatabase): boolean {
  try {
    window.localStorage.setItem(DB_KEY, JSON.stringify(db));
    return true;
  } catch {
    return false;
  }
}

export function loadReportDetailsCache(): Record<string, FinalReportDetailedSections> {
  try {
    const raw = window.localStorage.getItem(REPORT_DETAILS_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as Record<string, FinalReportDetailedSections>;
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

export function saveReportDetailsEntry(
  reportId: string,
  details?: FinalReportDetailedSections
): void {
  if (!reportId || !details) return;
  try {
    const current = loadReportDetailsCache();
    const entries = Object.entries({ ...current, [reportId]: details }).slice(-30);
    window.localStorage.setItem(REPORT_DETAILS_KEY, JSON.stringify(Object.fromEntries(entries)));
  } catch {
    // Ignore local cache quota errors
  }
}

export function loadAuthState(): AuthState {
  try {
    const raw = window.localStorage.getItem(AUTH_KEY);
    if (!raw) {
      return { isAuthenticated: false, isDemoMode: false, user: null };
    }
    const parsed = JSON.parse(raw) as AuthState;
    if (typeof parsed.isAuthenticated !== 'boolean') {
      return { isAuthenticated: false, isDemoMode: false, user: null };
    }
    return parsed;
  } catch {
    return { isAuthenticated: false, isDemoMode: false, user: null };
  }
}

export function saveAuthState(auth: AuthState): void {
  try {
    window.localStorage.setItem(AUTH_KEY, JSON.stringify(auth));
  } catch {
    // Ignore storage quota errors for auth metadata
  }
}

export function loadIdeaDraft(): IdeaDraft | null {
  try {
    const raw = window.localStorage.getItem(DRAFT_KEY);
    if (!raw) return null;
    return JSON.parse(raw) as IdeaDraft;
  } catch {
    return null;
  }
}

export function saveIdeaDraft(draft: IdeaDraft | null): void {
  try {
    if (!draft) {
      window.localStorage.removeItem(DRAFT_KEY);
    } else {
      window.localStorage.setItem(DRAFT_KEY, JSON.stringify(draft));
    }
  } catch {
    // Ignore draft storage errors
  }
}
