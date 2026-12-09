import {
  AlertTriangle,
  BrainCircuit,
  Calendar,
  CheckCircle2,
  ClipboardList,
  Download,
  ExternalLink,
  FileSearch,
  Filter,
  GitCompare,
  History,
  Layers,
  Printer,
  RefreshCw,
  Search,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Trash2,
  Users,
} from 'lucide-react';
import { motion } from 'motion/react';
import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { ConfirmModal } from '../components/common/ConfirmModal';
import { EmptyState } from '../components/common/EmptyState';
import { AssumptionConfirmationModal } from '../components/insights/AssumptionConfirmationModal';
import { EvidenceDrawerModal } from '../components/insights/EvidenceDrawerModal';
import { InsightsPrintSheet } from '../components/insights/InsightsPrintSheet';
import { useTheme } from '../context/ThemeContext';
import { useValidator } from '../context/ValidatorContext';
import { runInterviewInsightsWithAI } from '../services/analysisService';
import { buildInterviewInsightsMarkdown, downloadTextFile } from '../services/reportService';
import type {
  AssumptionEvaluation,
  EvidenceClassification,
  InterviewEvidenceItem,
  InterviewInsightsReport,
  InterviewSession,
  ValidationItem,
  ValidationStatus,
} from '../types/validator';

type InsightsTab =
  | 'pain-points'
  | 'participants'
  | 'sentiment'
  | 'assumptions'
  | 'evidence'
  | 'export';

function hasRecordedInterviewContent(session: InterviewSession): boolean {
  if ((session.notes ?? '').trim().length > 0) return true;
  return Object.values(session.responses ?? {}).some(
    (v) => typeof v === 'string' && v.trim().length > 0
  );
}

const CONFIDENCE_STYLE: Record<'low' | 'medium' | 'high', string> = {
  low: 'text-[#7A5210] bg-[#E9B96D]/25',
  medium: 'text-[#5D4BC4] bg-[#A69AEF]/20',
  high: 'text-[#1F6B4E] bg-[#70B99A]/20',
};

const VALIDATION_BADGE: Record<ValidationStatus, string> = {
  'Not tested': 'bg-[#EBEAF5] text-[#5D5B74]',
  Testing: 'bg-[#E9B96D]/25 text-[#7A5210]',
  'Supported by evidence': 'bg-[#70B99A]/20 text-[#1F6B4E]',
  'Challenged by evidence': 'bg-rose-100 text-rose-800',
};

export function InterviewInsightsPage() {
  const {
    db,
    auth,
    activeIdea,
    saveInterviewInsightsReport,
    deleteInterviewInsightsReport,
    confirmValidationStatusChange,
    getAuthHeaders,
    notify,
  } = useValidator();
  const { isDark } = useTheme();
  const navigate = useNavigate();

  // Filters & controls
  const [ideaFilter, setIdeaFilter] = useState<string>(() => activeIdea?.id ?? 'all');
  const [segmentFilter, setSegmentFilter] = useState<string>('all');
  const [dateFrom, setDateFrom] = useState<string>('');
  const [dateTo, setDateTo] = useState<string>('');
  const [selectedInterviewIds, setSelectedInterviewIds] = useState<string[]>([]);
  const [showInterviewPicker, setShowInterviewPicker] = useState(false);

  // Active report & analysis state
  const [activeReportId, setActiveReportId] = useState<string | null>(
    () => db.interviewInsights?.[0]?.id ?? null
  );
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [analysisError, setAnalysisError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<InsightsTab>('pain-points');

  // Explorer / search / modals
  const [inspectedEvidence, setInspectedEvidence] = useState<InterviewEvidenceItem | null>(null);
  const [participantSearch, setParticipantSearch] = useState('');
  const [evidenceSearch, setEvidenceSearch] = useState('');
  const [evidenceClassFilter, setEvidenceClassFilter] = useState<'all' | EvidenceClassification>(
    'all'
  );
  const [confirmTarget, setConfirmTarget] = useState<{
    validation: ValidationItem;
    evaluation: AssumptionEvaluation | null;
  } | null>(null);
  const [deleteReportTarget, setDeleteReportTarget] = useState<InterviewInsightsReport | null>(
    null
  );

  // Sync default idea filter if activeIdea changes when no custom selection is active
  useEffect(() => {
    if (ideaFilter !== 'all' && !db.ideas.some((i) => i.id === ideaFilter)) {
      setIdeaFilter(activeIdea?.id ?? 'all');
    }
  }, [db.ideas, activeIdea, ideaFilter]);

  const savedReports = useMemo(() => db.interviewInsights ?? [], [db.interviewInsights]);

  const activeReport = useMemo(() => {
    if (savedReports.length === 0) return null;
    if (activeReportId) {
      const exact = savedReports.find((r) => r.id === activeReportId);
      if (exact) return exact;
    }
    return savedReports[0];
  }, [savedReports, activeReportId]);

  // Real-time workspace dataset preview for the selected filters
  const scopedData = useMemo(() => {
    const ideaScopedInterviews = db.interviews.filter((s) =>
      ideaFilter === 'all' ? true : s.ideaId === ideaFilter
    );

    const availableSegments = Array.from(
      new Set(
        ideaScopedInterviews
          .map((s) => (s.participantSegment ?? '').trim() || 'Unspecified segment')
          .filter(Boolean)
      )
    ).sort((a, b) => a.localeCompare(b));

    const filteredInterviews = ideaScopedInterviews.filter((s) => {
      if (segmentFilter !== 'all') {
        const seg = (s.participantSegment ?? '').trim() || 'Unspecified segment';
        if (seg !== segmentFilter) return false;
      }
      if (dateFrom && s.scheduledDate && s.scheduledDate < dateFrom) return false;
      if (dateTo && s.scheduledDate && s.scheduledDate > dateTo) return false;
      return true;
    });

    const plannedInterviews = filteredInterviews.filter((s) => s.status === 'Planned');
    const completedInterviews = filteredInterviews.filter((s) => s.status === 'Completed');
    const eligibleInterviews = completedInterviews.filter(hasRecordedInterviewContent);
    const emptyCompletedInterviews = completedInterviews.length - eligibleInterviews.length;

    const scopedQuestions = db.questions.filter((q) =>
      ideaFilter === 'all' ? true : q.ideaId === ideaFilter
    );
    const scopedValidations = db.validations.filter((v) =>
      ideaFilter === 'all' ? true : v.ideaId === ideaFilter
    );

    let totalQuestionsExpected = 0;
    let answeredResponsesCount = 0;
    const segmentCounts = new Map<string, number>();

    for (const session of eligibleInterviews) {
      const seg = (session.participantSegment ?? '').trim() || 'Unspecified segment';
      segmentCounts.set(seg, (segmentCounts.get(seg) ?? 0) + 1);
      const qCount = db.questions.filter((q) => q.ideaId === session.ideaId).length;
      totalQuestionsExpected += qCount;
      answeredResponsesCount += Object.values(session.responses ?? {}).filter(
        (v) => typeof v === 'string' && v.trim().length > 0
      ).length;
    }

    const segmentChartData = Array.from(segmentCounts.entries()).map(([segment, count]) => ({
      segment: segment.length > 22 ? `${segment.slice(0, 20)}...` : segment,
      fullSegment: segment,
      count,
    }));

    const supportedCount = scopedValidations.filter(
      (v) => v.status === 'Supported by evidence'
    ).length;
    const challengedCount = scopedValidations.filter(
      (v) => v.status === 'Challenged by evidence'
    ).length;
    const unresolvedCount = scopedValidations.filter(
      (v) => v.status === 'Not tested' || v.status === 'Testing'
    ).length;

    const uniqueParticipantsInScope = new Set(
      eligibleInterviews.map((s) => s.participantLabel.trim().toLowerCase())
    ).size;

    return {
      availableSegments,
      filteredInterviews,
      plannedInterviews,
      completedInterviews,
      eligibleInterviews,
      emptyCompletedInterviews,
      scopedQuestions,
      scopedValidations,
      totalQuestionsExpected,
      answeredResponsesCount,
      missingResponsesCount: Math.max(0, totalQuestionsExpected - answeredResponsesCount),
      segmentChartData,
      supportedCount,
      challengedCount,
      unresolvedCount,
      uniqueParticipantsInScope,
    };
  }, [db.interviews, db.questions, db.validations, ideaFilter, segmentFilter, dateFrom, dateTo]);

  // Prune selectedInterviewIds when filters change
  useEffect(() => {
    const validIds = new Set(scopedData.eligibleInterviews.map((s) => s.id));
    setSelectedInterviewIds((prev) => prev.filter((id) => validIds.has(id)));
  }, [scopedData.eligibleInterviews]);

  const evidenceById = useMemo(() => {
    const map = new Map<string, InterviewEvidenceItem>();
    for (const ev of activeReport?.evidenceItems ?? []) {
      map.set(ev.evidenceId, ev);
    }
    return map;
  }, [activeReport]);

  const handleRunAnalysis = async (mode: 'all' | 'selected') => {
    const targetIds = mode === 'selected' ? selectedInterviewIds : undefined;
    if (mode === 'selected' && (!targetIds || targetIds.length === 0)) {
      notify('Select at least one completed interview to analyze.', 'error');
      return;
    }

    setAnalysisError(null);
    setIsAnalyzing(true);
    try {
      const headers = await getAuthHeaders();
      const report = await runInterviewInsightsWithAI(
        {
          ideas: db.ideas,
          questions: db.questions,
          interviews: db.interviews,
          validations: db.validations,
          filters: {
            ideaId: ideaFilter,
            selectedInterviewIds: targetIds,
            segment: segmentFilter,
            dateFrom,
            dateTo,
          },
        },
        headers
      );
      saveInterviewInsightsReport(report);
      setActiveReportId(report.id);
      setActiveTab('pain-points');
      if (report.dataset.eligibleInterviewsAnalyzed === 0) {
        notify(
          'Analysis completed with 0 eligible completed interviews. Complete interviews first.',
          'info'
        );
      } else {
        notify(
          `Analyzed ${report.dataset.eligibleInterviewsAnalyzed} interview(s) with ${report.verificationReport.verifiedEvidenceCount} verified quotes.`
        );
      }
    } catch (err) {
      const msg =
        err instanceof Error
          ? err.message
          : 'Failed to analyze customer interviews. Please try again.';
      setAnalysisError(msg);
      notify(msg, 'error');
    } finally {
      setIsAnalyzing(false);
    }
  };

  const toggleInterviewSelection = (id: string) => {
    setSelectedInterviewIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const handleDownloadMarkdown = () => {
    if (!activeReport) return;
    const md = buildInterviewInsightsMarkdown(activeReport);
    const slug = activeReport.ideaName.toLowerCase().replace(/[^a-z0-9]+/g, '-');
    downloadTextFile(`${slug}-interview-insights.md`, md, 'text/markdown');
    notify('Interview Insights Report downloaded as Markdown.');
  };

  const confirmerLabel =
    auth.user?.name && auth.user?.email
      ? `${auth.user.name} (${auth.user.email})`
      : auth.user?.name || auth.user?.email || 'Founder';

  const filteredParticipants = useMemo(() => {
    const rows = activeReport?.participantComparisons ?? [];
    const q = participantSearch.trim().toLowerCase();
    if (!q) return rows;
    return rows.filter(
      (r) =>
        r.participantLabel.toLowerCase().includes(q) ||
        r.customerSegment.toLowerCase().includes(q) ||
        r.problemsExperienced.some((p) => p.toLowerCase().includes(q)) ||
        r.currentWorkarounds.some((w) => w.toLowerCase().includes(q))
    );
  }, [activeReport, participantSearch]);

  const filteredEvidence = useMemo(() => {
    const items = activeReport?.evidenceItems ?? [];
    const q = evidenceSearch.trim().toLowerCase();
    return items.filter((ev) => {
      if (evidenceClassFilter !== 'all' && ev.classification !== evidenceClassFilter) {
        return false;
      }
      if (!q) return true;
      return (
        ev.evidenceId.toLowerCase().includes(q) ||
        ev.participantLabel.toLowerCase().includes(q) ||
        ev.participantSegment.toLowerCase().includes(q) ||
        ev.originalQuestion.toLowerCase().includes(q) ||
        ev.exactResponse.toLowerCase().includes(q) ||
        ev.supportingQuotation.toLowerCase().includes(q)
      );
    });
  }, [activeReport, evidenceSearch, evidenceClassFilter]);

  const auditsByValidationId = useMemo(() => {
    const map = new Map<string, NonNullable<typeof db.validationAudits>>();
    for (const entry of db.validationAudits ?? []) {
      const list = map.get(entry.validationId) ?? [];
      list.push(entry);
      map.set(entry.validationId, list);
    }
    return map;
  }, [db.validationAudits]);

  const renderEvidenceChip = (evId: string, prefix?: string) => {
    const ev = evidenceById.get(evId);
    if (!ev) return null;
    return (
      <button
        key={evId}
        type="button"
        onClick={() => setInspectedEvidence(ev)}
        className="clay-btn-secondary inline-flex items-center gap-1.5 px-2.5 py-1 text-[11px] font-medium text-[#25243A] hover:text-[#7865D9] text-left"
      >
        <FileSearch className="h-3 w-3 shrink-0 text-[#7865D9]" aria-hidden="true" />
        <span className="font-mono text-[#7865D9] shrink-0">{ev.evidenceId}</span>
        <span>
          {prefix ? `${prefix}: ` : ''}
          {ev.participantLabel}
        </span>
      </button>
    );
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.2 }}
      className="space-y-6"
    >
      <div className="no-print space-y-6">
        {/* Header & Analysis Controls */}
        <section className="clay-card p-6 space-y-5">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <div className="space-y-1">
              <div className="flex items-center gap-2 text-xs font-semibold text-[#7865D9]">
                <BrainCircuit className="h-4 w-4" aria-hidden="true" />
                <span>Customer Discovery Intelligence</span>
              </div>
              <h2 className="font-display text-xl font-bold text-[#25243A]">
                AI Interview Insights Engine
              </h2>
              <p className="text-xs text-[#77758D] max-w-2xl leading-relaxed">
                Analyze completed customer interviews into traceable recurring pain points,
                participant comparisons, and evidence-backed assumption reviews. Planned
                interviews and empty records are strictly excluded.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5 shrink-0">
              <Link
                to="/app/interviews"
                className="clay-btn-secondary inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold whitespace-nowrap shrink-0"
              >
                <ExternalLink className="h-3.5 w-3.5 text-[#7865D9]" aria-hidden="true" />
                <span>Manage Interviews</span>
              </Link>
              {activeReport && (
                <>
                  <button
                    type="button"
                    disabled={isAnalyzing}
                    onClick={() => handleRunAnalysis('all')}
                    className="clay-btn-secondary inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold whitespace-nowrap shrink-0 disabled:opacity-60"
                  >
                    <RefreshCw
                      className={`h-3.5 w-3.5 text-[#7865D9] ${
                        isAnalyzing ? 'animate-spin' : ''
                      }`}
                      aria-hidden="true"
                    />
                    <span>Refresh Analysis</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => window.print()}
                    className="clay-btn-secondary inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold whitespace-nowrap shrink-0"
                  >
                    <Printer className="h-3.5 w-3.5 text-[#7865D9]" aria-hidden="true" />
                    <span>PDF</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleDownloadMarkdown}
                    className="clay-btn-secondary inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold whitespace-nowrap shrink-0"
                  >
                    <Download className="h-3.5 w-3.5 text-[#7865D9]" aria-hidden="true" />
                    <span>Markdown</span>
                  </button>
                </>
              )}
            </div>
          </div>

          {/* Filters Row */}
          <div className="clay-panel p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <div className="space-y-1">
              <label
                htmlFor="insights-idea-filter"
                className="flex items-center gap-1.5 text-xs font-semibold text-[#25243A]"
              >
                <Filter className="h-3.5 w-3.5 text-[#7865D9]" aria-hidden="true" />
                Startup Idea
              </label>
              <select
                id="insights-idea-filter"
                value={ideaFilter}
                onChange={(e) => {
                  setIdeaFilter(e.target.value);
                  setSegmentFilter('all');
                }}
                className="clay-input w-full px-3 py-2 text-xs font-medium"
              >
                <option value="all">All Startup Ideas ({db.ideas.length})</option>
                {db.ideas.map((idea) => (
                  <option key={idea.id} value={idea.id}>
                    {idea.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1">
              <label
                htmlFor="insights-segment-filter"
                className="flex items-center gap-1.5 text-xs font-semibold text-[#25243A]"
              >
                <Users className="h-3.5 w-3.5 text-[#7865D9]" aria-hidden="true" />
                Customer Segment
              </label>
              <select
                id="insights-segment-filter"
                value={segmentFilter}
                onChange={(e) => setSegmentFilter(e.target.value)}
                className="clay-input w-full px-3 py-2 text-xs font-medium"
              >
                <option value="all">
                  All Segments ({scopedData.availableSegments.length})
                </option>
                {scopedData.availableSegments.map((seg) => (
                  <option key={seg} value={seg}>
                    {seg}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1">
              <label
                htmlFor="insights-date-from"
                className="flex items-center gap-1.5 text-xs font-semibold text-[#25243A]"
              >
                <Calendar className="h-3.5 w-3.5 text-[#7865D9]" aria-hidden="true" />
                From Date
              </label>
              <input
                id="insights-date-from"
                type="date"
                value={dateFrom}
                onChange={(e) => setDateFrom(e.target.value)}
                className="clay-input w-full px-3 py-1.5 text-xs"
              />
            </div>

            <div className="space-y-1">
              <label
                htmlFor="insights-date-to"
                className="flex items-center gap-1.5 text-xs font-semibold text-[#25243A]"
              >
                <Calendar className="h-3.5 w-3.5 text-[#7865D9]" aria-hidden="true" />
                To Date
              </label>
              <input
                id="insights-date-to"
                type="date"
                value={dateTo}
                onChange={(e) => setDateTo(e.target.value)}
                className="clay-input w-full px-3 py-1.5 text-xs"
              />
            </div>
          </div>

          {/* Eligibility Preview & Primary Run Buttons */}
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pt-1">
            <div className="space-y-1 text-xs">
              <p className="text-[#25243A] font-medium tabular-nums">
                Eligible Completed Interviews Ready for Analysis:{' '}
                <strong className="font-mono text-[#7865D9] text-sm">
                  {scopedData.eligibleInterviews.length}
                </strong>
                {scopedData.plannedInterviews.length > 0 && (
                  <span className="text-[#77758D] ml-2">
                    ({scopedData.plannedInterviews.length} Planned excluded)
                  </span>
                )}
                {scopedData.emptyCompletedInterviews > 0 && (
                  <span className="text-[#77758D] ml-2">
                    ({scopedData.emptyCompletedInterviews} Completed with no recorded responses excluded)
                  </span>
                )}
              </p>
              {savedReports.length > 0 && (
                <div className="flex flex-wrap items-center gap-2 pt-1">
                  <span className="inline-flex items-center gap-1 text-[#77758D]">
                    <History className="h-3.5 w-3.5 text-[#7865D9]" aria-hidden="true" />
                    Previous Analyses:
                  </span>
                  <select
                    aria-label="Select previous interview analysis"
                    value={activeReport?.id ?? ''}
                    onChange={(e) => setActiveReportId(e.target.value)}
                    className="clay-input px-2.5 py-1 text-xs max-w-xs"
                  >
                    {savedReports.map((rep) => (
                      <option key={rep.id} value={rep.id}>
                        {rep.scopeLabel} · {new Date(rep.generatedAt).toLocaleString()} (
                        {rep.dataset.eligibleInterviewsAnalyzed} interviews)
                      </option>
                    ))}
                  </select>
                  {activeReport && (
                    <button
                      type="button"
                      onClick={() => setDeleteReportTarget(activeReport)}
                      aria-label="Delete selected analysis snapshot"
                      className="rounded-lg p-1.5 text-[#77758D] hover:bg-rose-50 hover:text-rose-700"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2.5 shrink-0">
              <button
                type="button"
                onClick={() => setShowInterviewPicker((p) => !p)}
                className="clay-btn-secondary px-3.5 py-2 text-xs font-semibold whitespace-nowrap shrink-0"
              >
                {showInterviewPicker
                  ? 'Hide Interview Selector'
                  : `Select Specific (${selectedInterviewIds.length})`}
              </button>

              {selectedInterviewIds.length > 0 && (
                <button
                  type="button"
                  disabled={isAnalyzing}
                  onClick={() => handleRunAnalysis('selected')}
                  className="clay-btn-secondary inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold whitespace-nowrap shrink-0 disabled:opacity-60"
                >
                  <Sparkles
                    className={`h-3.5 w-3.5 text-[#7865D9] ${
                      isAnalyzing ? 'animate-pulse' : ''
                    }`}
                    aria-hidden="true"
                  />
                  <span>Analyze Selected ({selectedInterviewIds.length})</span>
                </button>
              )}

              <button
                type="button"
                disabled={isAnalyzing}
                onClick={() => handleRunAnalysis('all')}
                className="clay-btn-primary inline-flex items-center gap-2 px-4 py-2.5 text-xs font-semibold whitespace-nowrap shrink-0 disabled:opacity-60"
              >
                <Sparkles
                  className={`h-4 w-4 ${isAnalyzing ? 'animate-pulse' : ''}`}
                  aria-hidden="true"
                />
                <span>
                  {isAnalyzing
                    ? 'Analyzing Interviews...'
                    : `Analyze All Completed (${scopedData.eligibleInterviews.length})`}
                </span>
              </button>
            </div>
          </div>

          {/* Optional Interview Selector */}
          {showInterviewPicker && (
            <div className="clay-inset p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="font-semibold text-[#25243A]">
                  Select Completed Interviews with Recorded Responses
                </span>
                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={() =>
                      setSelectedInterviewIds(scopedData.eligibleInterviews.map((s) => s.id))
                    }
                    className="font-semibold text-[#7865D9] hover:underline"
                  >
                    Select All ({scopedData.eligibleInterviews.length})
                  </button>
                  <button
                    type="button"
                    onClick={() => setSelectedInterviewIds([])}
                    className="font-semibold text-[#77758D] hover:underline"
                  >
                    Clear
                  </button>
                </div>
              </div>
              {scopedData.eligibleInterviews.length === 0 ? (
                <p className="text-xs text-[#77758D]">
                  No completed interviews with recorded responses match the current filters.
                </p>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2.5">
                  {scopedData.eligibleInterviews.map((session) => {
                    const checked = selectedInterviewIds.includes(session.id);
                    const answered = Object.values(session.responses ?? {}).filter(
                      (v) => v.trim().length > 0
                    ).length;
                    return (
                      <label
                        key={session.id}
                        className={`clay-card p-3 flex items-start gap-2.5 cursor-pointer text-xs ${
                          checked ? 'ring-2 ring-[#7865D9]' : ''
                        }`}
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => toggleInterviewSelection(session.id)}
                          className="mt-0.5 accent-[#7865D9]"
                        />
                        <div className="min-w-0">
                          <p className="font-semibold text-[#25243A] truncate">
                            {session.participantLabel}
                          </p>
                          <p className="text-[#77758D] truncate">
                            {session.participantSegment || 'Unspecified segment'} ·{' '}
                            {session.scheduledDate}
                          </p>
                          <p className="text-[11px] text-[#7865D9] tabular-nums">
                            {answered} script responses
                            {session.notes?.trim() ? ' + behavioural notes' : ''}
                          </p>
                        </div>
                      </label>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {analysisError && (
            <div className="rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-800 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <span>{analysisError}</span>
              <button
                type="button"
                onClick={() =>
                  handleRunAnalysis(selectedInterviewIds.length > 0 ? 'selected' : 'all')
                }
                className="font-semibold underline whitespace-nowrap self-start sm:self-auto"
              >
                Retry Analysis
              </button>
            </div>
          )}
        </section>

        {/* Overview Statistics (100% Real Stored Records) */}
        <section aria-label="Overview statistics" className="grid grid-cols-2 md:grid-cols-4 xl:grid-cols-7 gap-3">
          <div className="clay-card p-4 space-y-1">
            <span className="text-[11px] font-semibold text-[#77758D]">
              Completed Interviews
            </span>
            <p className="font-display text-2xl font-bold text-[#25243A] tabular-nums">
              {scopedData.completedInterviews.length}
            </p>
            <span className="text-[11px] text-[#77758D] block tabular-nums">
              {scopedData.eligibleInterviews.length} eligible w/ notes
            </span>
          </div>

          <div className="clay-card p-4 space-y-1">
            <span className="text-[11px] font-semibold text-[#77758D]">
              Unique Participants
            </span>
            <p className="font-display text-2xl font-bold text-[#25243A] tabular-nums">
              {activeReport
                ? activeReport.dataset.uniqueParticipantsAnalyzed
                : scopedData.uniqueParticipantsInScope}
            </p>
            <span className="text-[11px] text-[#77758D] block">
              {activeReport ? 'In active report' : 'Eligible in scope'}
            </span>
          </div>

          <div className="clay-card p-4 space-y-1">
            <span className="text-[11px] font-semibold text-[#77758D]">
              Customer Segments
            </span>
            <p className="font-display text-2xl font-bold text-[#25243A] tabular-nums">
              {activeReport
                ? activeReport.dataset.segmentsRepresented.length
                : scopedData.segmentChartData.length}
            </p>
            <span className="text-[11px] text-[#77758D] block">Represented</span>
          </div>

          <div className="clay-card p-4 space-y-1">
            <span className="text-[11px] font-semibold text-[#77758D]">
              Recurring Pain Points
            </span>
            <p className="font-display text-2xl font-bold text-[#7865D9] tabular-nums">
              {activeReport ? activeReport.recurringPainPoints.length : 0}
            </p>
            <span className="text-[11px] text-[#77758D] block">
              {activeReport ? 'Evidence-verified' : 'Run analysis'}
            </span>
          </div>

          <div className="clay-card p-4 space-y-1">
            <span className="text-[11px] font-semibold text-[#77758D]">
              Assumptions Supported
            </span>
            <p className="font-display text-2xl font-bold text-[#1F6B4E] tabular-nums">
              {scopedData.supportedCount}
            </p>
            <span className="text-[11px] text-[#77758D] block">Confirmed in Tracker</span>
          </div>

          <div className="clay-card p-4 space-y-1">
            <span className="text-[11px] font-semibold text-[#77758D]">
              Assumptions Challenged
            </span>
            <p className="font-display text-2xl font-bold text-rose-700 tabular-nums">
              {scopedData.challengedCount}
            </p>
            <span className="text-[11px] text-[#77758D] block">Confirmed in Tracker</span>
          </div>

          <div className="clay-card p-4 space-y-1">
            <span className="text-[11px] font-semibold text-[#77758D]">
              Unresolved Findings
            </span>
            <p className="font-display text-2xl font-bold text-[#7A5210] tabular-nums">
              {scopedData.unresolvedCount}
            </p>
            <span className="text-[11px] text-[#77758D] block">
              {activeReport
                ? `${activeReport.unansweredQuestions.length} open gaps`
                : 'Not tested / Testing'}
            </span>
          </div>
        </section>

        {/* Interview Coverage & Sample Size Warning */}
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-5 clay-card p-6 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <h3 className="font-display text-base font-bold text-[#25243A]">
                Interview Coverage
              </h3>
              <span className="text-xs font-mono text-[#7865D9] tabular-nums">
                {scopedData.answeredResponsesCount}/{scopedData.totalQuestionsExpected} answered
              </span>
            </div>

            <div className="grid grid-cols-2 gap-3 text-xs tabular-nums">
              <div className="clay-inset p-3 space-y-0.5">
                <span className="text-[#77758D]">Completed vs Planned</span>
                <p className="text-base font-bold text-[#25243A]">
                  {scopedData.completedInterviews.length} /{' '}
                  {scopedData.plannedInterviews.length}
                </p>
              </div>
              <div className="clay-inset p-3 space-y-0.5">
                <span className="text-[#77758D]">Eligible for Analysis</span>
                <p className="text-base font-bold text-[#1F6B4E]">
                  {scopedData.eligibleInterviews.length}
                </p>
              </div>
              <div className="clay-inset p-3 space-y-0.5">
                <span className="text-[#77758D]">Questions Answered</span>
                <p className="text-base font-bold text-[#25243A]">
                  {scopedData.answeredResponsesCount}
                </p>
              </div>
              <div className="clay-inset p-3 space-y-0.5">
                <span className="text-[#77758D]">Missing Responses</span>
                <p className="text-base font-bold text-[#7A5210]">
                  {scopedData.missingResponsesCount}
                </p>
              </div>
            </div>

            {scopedData.eligibleInterviews.length < 6 && (
              <div className="clay-inset px-3.5 py-3 flex items-start gap-2.5 text-xs text-[#7A5210]">
                <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" aria-hidden="true" />
                <span>
                  {scopedData.eligibleInterviews.length === 0
                    ? 'Zero completed interviews with recorded responses in the current filter scope. Complete at least 1 interview on Customer Interviews before pattern analysis.'
                    : scopedData.eligibleInterviews.length < 3
                      ? `Small sample size (${scopedData.eligibleInterviews.length} interview${
                          scopedData.eligibleInterviews.length === 1 ? '' : 's'
                        }). Findings represent individual cases only and are unreliable for cross-segment comparisons.`
                      : `Exploratory sample (${scopedData.eligibleInterviews.length} interviews). Patterns are directional early signals — collect 6–10+ interviews per segment before high-confidence decisions.`}
                </span>
              </div>
            )}
          </div>

          <div className="lg:col-span-7 clay-card p-6 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h3 className="font-display text-base font-bold text-[#25243A]">
                Participants by Customer Segment
              </h3>
              <span className="text-xs text-[#77758D]">Eligible completed interviews</span>
            </div>
            {scopedData.segmentChartData.length === 0 ? (
              <div className="h-44 clay-inset flex items-center justify-center text-xs text-[#77758D]">
                No completed interviews with responses in this scope yet.
              </div>
            ) : (
              <div className="h-44 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={scopedData.segmentChartData}
                    margin={{ top: 8, right: 16, left: -18, bottom: 0 }}
                  >
                    <CartesianGrid
                      strokeDasharray="3 3"
                      stroke={isDark ? '#37364C' : '#E2DFF2'}
                      vertical={false}
                    />
                    <XAxis
                      dataKey="segment"
                      tick={{ fontSize: 11, fill: isDark ? '#B0ADC5' : '#77758D' }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <YAxis
                      allowDecimals={false}
                      tick={{ fontSize: 11, fill: isDark ? '#B0ADC5' : '#77758D' }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <Tooltip
                      cursor={{
                        fill: isDark ? 'rgba(169, 154, 245, 0.1)' : 'rgba(120, 101, 217, 0.08)',
                      }}
                      contentStyle={{
                        backgroundColor: isDark ? '#252539' : '#FFFFFF',
                        color: isDark ? '#F3F0FF' : '#25243A',
                        borderRadius: '14px',
                        border: `1px solid ${isDark ? '#37364C' : '#EBEAF5'}`,
                        fontSize: '12px',
                      }}
                    />
                    <Bar
                      dataKey="count"
                      name="Participants"
                      fill={isDark ? '#A99AF5' : '#7865D9'}
                      radius={[8, 8, 0, 0]}
                      maxBarSize={48}
                    />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            )}
          </div>
        </section>

        {/* Loading Shimmer State */}
        {isAnalyzing && (
          <div className="clay-card p-6 space-y-4">
            <div className="flex items-center gap-3">
              <Sparkles className="h-5 w-5 text-[#7865D9] animate-pulse" aria-hidden="true" />
              <div>
                <h3 className="font-display text-sm font-bold text-[#25243A]">
                  Synthesizing Completed Customer Interviews...
                </h3>
                <p className="text-xs text-[#77758D]">
                  Extracting verbatim quotations, comparing participants, and verifying evidence
                  references against stored records.
                </p>
              </div>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              <div className="h-20 rounded-2xl clay-shimmer" />
              <div className="h-20 rounded-2xl clay-shimmer" />
              <div className="h-20 rounded-2xl clay-shimmer" />
            </div>
          </div>
        )}

        {/* Active Report Workspace */}
        {!activeReport ? (
          <EmptyState
            icon={BrainCircuit}
            title="No AI Interview Insights analysis run yet"
            description="Select your Startup Idea or filters above and click Analyze All Completed Interviews to convert recorded customer conversations into traceable pain points and assumption checks."
            actionLabel={
              scopedData.eligibleInterviews.length > 0
                ? `Analyze ${scopedData.eligibleInterviews.length} Completed Interview${
                    scopedData.eligibleInterviews.length === 1 ? '' : 's'
                  }`
                : 'Go to Customer Interviews'
            }
            onAction={() => {
              if (scopedData.eligibleInterviews.length > 0) {
                handleRunAnalysis('all');
              } else {
                navigate('/app/interviews');
              }
            }}
          />
        ) : (
          <div className="space-y-6">
            {/* Integrity & Provenance Strip */}
            <div className="clay-panel px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-xs">
              <div className="flex items-center gap-2 text-[#25243A]">
                <ShieldCheck className="h-4 w-4 text-[#1F6B4E] shrink-0" aria-hidden="true" />
                <span>
                  <strong>Report Scope:</strong> {activeReport.scopeLabel} ·{' '}
                  {new Date(activeReport.generatedAt).toLocaleString()}
                </span>
              </div>
              <div className="flex flex-wrap items-center gap-3 text-[#77758D] tabular-nums">
                <span>
                  <strong className="text-[#1F6B4E]">
                    {activeReport.verificationReport.verifiedEvidenceCount}
                  </strong>{' '}
                  verified excerpts
                </span>
                <span>·</span>
                <span>
                  <strong>
                    {activeReport.verificationReport.duplicateSubmissionsRemoved}
                  </strong>{' '}
                  duplicates removed
                </span>
                <span>·</span>
                <span>
                  <strong>
                    {activeReport.verificationReport.droppedUnverifiedReferencesCount}
                  </strong>{' '}
                  unverified AI refs filtered
                </span>
              </div>
            </div>

            {activeReport.dataset.sampleSizeWarning && (
              <div className="clay-inset px-4 py-3 flex items-start gap-2.5 text-xs text-[#7A5210]">
                <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" aria-hidden="true" />
                <span>{activeReport.dataset.sampleSizeWarning}</span>
              </div>
            )}

            {/* Navigation Tabs */}
            <div
              role="tablist"
              aria-label="Interview insights sections"
              className="flex flex-wrap items-center gap-2"
            >
              {(
                [
                  ['pain-points', `Pain Points & Summary (${activeReport.recurringPainPoints.length})`],
                  ['participants', `Participants & Segments (${activeReport.participantComparisons.length})`],
                  ['sentiment', `Sentiment & Contradictions (${activeReport.contradictions.length})`],
                  ['assumptions', `Assumptions & Next Steps (${activeReport.assumptionEvaluations.length})`],
                  ['evidence', `Evidence Explorer (${activeReport.evidenceItems.length})`],
                  ['export', 'Export Report'],
                ] as Array<[InsightsTab, string]>
              ).map(([tabKey, label]) => (
                <button
                  key={tabKey}
                  type="button"
                  role="tab"
                  aria-selected={activeTab === tabKey}
                  onClick={() => setActiveTab(tabKey)}
                  className={`px-3.5 py-2 rounded-xl text-xs font-semibold transition-all whitespace-nowrap shrink-0 ${
                    activeTab === tabKey
                      ? 'clay-btn-primary'
                      : 'clay-btn-secondary text-[#77758D]'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>

            {/* TAB 1: Pain Points & Executive Summary */}
            {activeTab === 'pain-points' && (
              <div className="space-y-6">
                <section className="clay-card p-6 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="font-display text-base font-bold text-[#25243A]">
                      Executive Synthesis
                    </h3>
                    <span className="text-xs font-semibold text-[#7865D9]">
                      AI Interpretation · Grounded in {activeReport.dataset.eligibleInterviewsAnalyzed}{' '}
                      interview(s)
                    </span>
                  </div>
                  <p className="text-sm text-[#25243A] leading-relaxed">
                    {activeReport.analysisSummary}
                  </p>
                  <p className="text-xs text-[#77758D]">{activeReport.methodologyNote}</p>
                </section>

                <section className="space-y-4">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="font-display text-lg font-bold text-[#25243A]">
                      Recurring Pain Point Detection
                    </h3>
                    <span className="text-xs text-[#77758D]">
                      Click any evidence ID to inspect original question &amp; verbatim response
                    </span>
                  </div>

                  {activeReport.recurringPainPoints.length === 0 ? (
                    <div className="clay-card p-6 text-sm text-[#77758D]">
                      No recurring pain points with verified supporting quotes were identified in
                      this dataset.
                    </div>
                  ) : (
                    <div className="space-y-4">
                      {activeReport.recurringPainPoints.map((pp) => (
                        <article key={pp.painPointId} className="clay-card p-6 space-y-4">
                          <div className="flex flex-col md:flex-row md:items-start justify-between gap-3">
                            <div className="space-y-1 flex-1">
                              <div className="flex flex-wrap items-center gap-2 text-xs">
                                <span
                                  className={`rounded-lg px-2.5 py-0.5 font-semibold ${
                                    CONFIDENCE_STYLE[pp.confidence]
                                  }`}
                                >
                                  Confidence: {pp.confidence}
                                </span>
                                <span className="font-mono font-semibold text-[#7865D9] tabular-nums">
                                  {pp.participantCount} of {pp.relevantParticipantsTotal}{' '}
                                  participants ({pp.percentage}%)
                                </span>
                                <span className="text-[#77758D]">·</span>
                                <span className="text-[#77758D]">
                                  Segments: {pp.affectedSegments.join(', ')}
                                </span>
                              </div>
                              <h4 className="font-display text-base font-bold text-[#25243A]">
                                {pp.title}
                              </h4>
                            </div>
                          </div>

                          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 text-xs">
                            <div className="clay-inset p-4 space-y-1.5">
                              <span className="font-semibold text-[#25243A]">
                                Observed Problem Pattern
                              </span>
                              <p className="text-[#25243A] leading-relaxed">{pp.description}</p>
                            </div>
                            <div className="clay-inset p-4 space-y-1.5">
                              <span className="font-semibold text-[#7865D9]">
                                AI Interpretation (Distinct from Direct Quotes)
                              </span>
                              <p className="text-[#25243A] leading-relaxed">
                                {pp.aiInterpretation}
                              </p>
                            </div>
                          </div>

                          {/* Actual Supporting Quotations */}
                          <div className="space-y-2">
                            <span className="text-xs font-semibold text-[#1F6B4E] block">
                              Actual Supporting Quotations ({pp.supportingEvidenceIds.length})
                            </span>
                            <div className="space-y-2">
                              {pp.supportingEvidenceIds.map((evId) => {
                                const ev = evidenceById.get(evId);
                                if (!ev) return null;
                                return (
                                  <div
                                    key={evId}
                                    className="clay-panel px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs"
                                  >
                                    <div className="space-y-1">
                                      <p className="text-[#25243A] italic leading-relaxed">
                                        &ldquo;{ev.supportingQuotation}&rdquo;
                                      </p>
                                      <p className="text-[#77758D]">
                                        <strong className="text-[#25243A]">
                                          {ev.participantLabel}
                                        </strong>{' '}
                                        · {ev.participantSegment} · {ev.originalQuestion}
                                      </p>
                                    </div>
                                    <button
                                      type="button"
                                      onClick={() => setInspectedEvidence(ev)}
                                      className="clay-btn-secondary px-3 py-1.5 font-mono text-[11px] font-semibold text-[#7865D9] whitespace-nowrap shrink-0"
                                    >
                                      Inspect {ev.evidenceId}
                                    </button>
                                  </div>
                                );
                              })}
                            </div>
                          </div>

                          {/* Contradictory Statements */}
                          {pp.contradictoryEvidenceIds.length > 0 && (
                            <div className="space-y-2">
                              <span className="text-xs font-semibold text-rose-700 block">
                                Contradictory Participant Statements (
                                {pp.contradictoryEvidenceIds.length})
                              </span>
                              <div className="flex flex-wrap gap-2">
                                {pp.contradictoryEvidenceIds.map((evId) =>
                                  renderEvidenceChip(evId, 'Contradicts')
                                )}
                              </div>
                            </div>
                          )}

                          {/* Limitations */}
                          {pp.limitations.length > 0 && (
                            <div className="text-xs text-[#77758D] pt-1">
                              <strong className="text-[#7A5210]">Evidence Limitations:</strong>{' '}
                              {pp.limitations.join(' · ')}
                            </div>
                          )}
                        </article>
                      ))}
                    </div>
                  )}
                </section>

                {/* Shared vs Unique vs Segment-Specific Breakdown */}
                <section className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <div className="clay-card p-5 space-y-2.5 text-xs">
                    <div className="flex items-center gap-2 font-semibold text-[#1F6B4E]">
                      <Layers className="h-4 w-4" aria-hidden="true" />
                      <span>Shared Problems ({activeReport.problemBreakdown.shared.length})</span>
                    </div>
                    {activeReport.problemBreakdown.shared.length === 0 ? (
                      <p className="text-[#77758D]">
                        Need 2+ participants reporting the same issue to confirm shared recurrence.
                      </p>
                    ) : (
                      <ul className="space-y-1.5 text-[#25243A]">
                        {activeReport.problemBreakdown.shared.map((item, idx) => (
                          <li key={idx}>
                            • <strong>{item.title}</strong> ({item.participantIds.length}{' '}
                            participants)
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>

                  <div className="clay-card p-5 space-y-2.5 text-xs">
                    <div className="flex items-center gap-2 font-semibold text-[#7A5210]">
                      <ClipboardList className="h-4 w-4" aria-hidden="true" />
                      <span>
                        Single-Participant Issues ({activeReport.problemBreakdown.unique.length})
                      </span>
                    </div>
                    {activeReport.problemBreakdown.unique.length === 0 ? (
                      <p className="text-[#77758D]">None isolated to a single interview.</p>
                    ) : (
                      <ul className="space-y-1.5 text-[#25243A]">
                        {activeReport.problemBreakdown.unique.map((item, idx) => (
                          <li key={idx}>• {item.title}</li>
                        ))}
                      </ul>
                    )}
                  </div>

                  <div className="clay-card p-5 space-y-2.5 text-xs">
                    <div className="flex items-center gap-2 font-semibold text-[#7865D9]">
                      <Users className="h-4 w-4" aria-hidden="true" />
                      <span>
                        Segment-Specific ({activeReport.problemBreakdown.segmentSpecific.length})
                      </span>
                    </div>
                    {activeReport.problemBreakdown.segmentSpecific.length === 0 ? (
                      <p className="text-[#77758D]">
                        No isolated segment-only pattern across multiple segments yet.
                      </p>
                    ) : (
                      <ul className="space-y-1.5 text-[#25243A]">
                        {activeReport.problemBreakdown.segmentSpecific.map((item, idx) => (
                          <li key={idx}>
                            • <strong>[{item.segment}]</strong> {item.title}
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                </section>
              </div>
            )}

            {/* TAB 2: Participant Comparison Workspace & Segment Insights */}
            {activeTab === 'participants' && (
              <div className="space-y-6">
                <section className="clay-card p-6 space-y-4">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div>
                      <h3 className="font-display text-base font-bold text-[#25243A]">
                        Interactive Participant Comparison Matrix
                      </h3>
                      <p className="text-xs text-[#77758D]">
                        Compare roles, segments, problems experienced, existing tools, workarounds,
                        and adoption signals side by side.
                      </p>
                    </div>
                    <div className="relative w-full sm:w-64">
                      <Search
                        className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-[#77758D]"
                        aria-hidden="true"
                      />
                      <input
                        type="search"
                        value={participantSearch}
                        onChange={(e) => setParticipantSearch(e.target.value)}
                        placeholder="Filter participants or tools..."
                        className="clay-input w-full pl-9 pr-3 py-2 text-xs"
                      />
                    </div>
                  </div>

                  {filteredParticipants.length === 0 ? (
                    <p className="clay-inset p-4 text-xs text-[#77758D]">
                      No participant records match your search query.
                    </p>
                  ) : (
                    <div className="overflow-x-auto">
                      <table className="w-full text-left text-xs border-collapse tabular-nums">
                        <thead>
                          <tr className="border-b border-[#DCD9EE] text-[#77758D]">
                            <th className="py-2.5 pr-4 font-semibold">Participant &amp; Role</th>
                            <th className="py-2.5 pr-4 font-semibold">Segment &amp; Date</th>
                            <th className="py-2.5 pr-4 font-semibold">Problems &amp; Frequency</th>
                            <th className="py-2.5 pr-4 font-semibold">Tools &amp; Workarounds</th>
                            <th className="py-2.5 pr-4 font-semibold">Dissatisfaction &amp; Requests</th>
                            <th className="py-2.5 font-semibold">Adoption &amp; Sources</th>
                          </tr>
                        </thead>
                        <tbody>
                          {filteredParticipants.map((row) => (
                            <tr
                              key={row.interviewId}
                              className="border-b border-[#DCD9EE]/50 align-top"
                            >
                              <td className="py-3 pr-4 min-w-[160px]">
                                <p className="font-semibold text-[#25243A]">
                                  {row.participantLabel}
                                </p>
                                <p className="text-[#77758D]">{row.participantRole}</p>
                                <p className="text-[11px] text-[#7865D9] mt-1">
                                  {row.questionsAnswered}/{row.totalQuestions} questions answered
                                </p>
                              </td>
                              <td className="py-3 pr-4 min-w-[140px]">
                                <p className="text-[#25243A] font-medium">{row.customerSegment}</p>
                                <p className="text-[#77758D]">{row.scheduledDate}</p>
                              </td>
                              <td className="py-3 pr-4 min-w-[200px] space-y-1">
                                <p className="text-[#25243A]">
                                  {row.problemsExperienced.join('; ') || 'None extracted'}
                                </p>
                                <p className="text-[#77758D]">Freq: {row.problemFrequency}</p>
                              </td>
                              <td className="py-3 pr-4 min-w-[180px] space-y-1">
                                <p className="text-[#25243A]">
                                  <strong>Tools:</strong>{' '}
                                  {row.existingToolsUsed.join(', ') || 'None mentioned'}
                                </p>
                                <p className="text-[#77758D]">
                                  <strong>Workarounds:</strong>{' '}
                                  {row.currentWorkarounds.join('; ') || 'None'}
                                </p>
                              </td>
                              <td className="py-3 pr-4 min-w-[180px] space-y-1">
                                <p className="text-[#25243A]">
                                  {row.dissatisfactionPoints.join('; ') || '—'}
                                </p>
                                {row.featureRequests.length > 0 && (
                                  <p className="text-[#77758D]">
                                    Asks: {row.featureRequests.join('; ')}
                                  </p>
                                )}
                              </td>
                              <td className="py-3 min-w-[180px] space-y-2">
                                <p className="text-[#25243A]">{row.adoptionWillingness}</p>
                                {row.contradictoryFeedback.length > 0 && (
                                  <p className="text-rose-700">
                                    Divergence: {row.contradictoryFeedback.join('; ')}
                                  </p>
                                )}
                                <div className="flex flex-wrap gap-1">
                                  {row.evidenceIds.slice(0, 2).map((evId) => {
                                    const ev = evidenceById.get(evId);
                                    if (!ev) return null;
                                    return (
                                      <button
                                        key={evId}
                                        type="button"
                                        onClick={() => setInspectedEvidence(ev)}
                                        className="font-mono text-[11px] font-semibold text-[#7865D9] hover:underline"
                                      >
                                        [{ev.evidenceId}]
                                      </button>
                                    );
                                  })}
                                </div>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </section>

                {/* Segment Comparison */}
                <section className="space-y-3">
                  <h3 className="font-display text-lg font-bold text-[#25243A]">
                    Segment Comparison
                  </h3>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {activeReport.segmentInsights.map((seg) => (
                      <article key={seg.segment} className="clay-card p-5 space-y-3 text-xs">
                        <div className="flex items-center justify-between gap-2">
                          <h4 className="font-display text-sm font-bold text-[#25243A]">
                            {seg.segment}
                          </h4>
                          <span className="font-mono font-semibold text-[#7865D9] tabular-nums">
                            {seg.participantCount} participant
                            {seg.participantCount === 1 ? '' : 's'}
                          </span>
                        </div>
                        <p className="text-[#25243A] leading-relaxed">{seg.summary}</p>
                        <div className="clay-inset p-3 space-y-1">
                          <p>
                            <strong className="text-[#25243A]">Key Problems:</strong>{' '}
                            <span className="text-[#77758D]">
                              {seg.keyProblems.join('; ') || 'None logged'}
                            </span>
                          </p>
                          <p>
                            <strong className="text-[#25243A]">Common Workarounds:</strong>{' '}
                            <span className="text-[#77758D]">
                              {seg.commonWorkarounds.join('; ') || 'None logged'}
                            </span>
                          </p>
                          {seg.adoptionBarriers.length > 0 && (
                            <p>
                              <strong className="text-rose-700">Adoption Barriers:</strong>{' '}
                              <span className="text-[#77758D]">
                                {seg.adoptionBarriers.join('; ')}
                              </span>
                            </p>
                          )}
                        </div>
                      </article>
                    ))}
                  </div>
                </section>
              </div>
            )}

            {/* TAB 3: Customer Sentiment, Behavioral Signals & Contradictions */}
            {activeTab === 'sentiment' && (
              <div className="space-y-6">
                <div className="clay-inset px-4 py-3 flex items-start gap-2.5 text-xs text-[#25243A]">
                  <ShieldAlert className="h-4 w-4 text-[#7865D9] shrink-0 mt-0.5" aria-hidden="true" />
                  <span>
                    <strong>Behavioral Discipline:</strong> Explicit emotional statements are
                    separated from AI-inferred behavioral patterns. Polite encouragement is never
                    counted as willingness to pay unless backed by explicit spend or commitment.
                  </span>
                </div>

                <section className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 text-xs">
                  <div className="clay-card p-5 space-y-2">
                    <h4 className="font-display text-sm font-bold text-rose-700">
                      Expressed Frustrations
                    </h4>
                    <ul className="space-y-1.5 text-[#25243A]">
                      {activeReport.sentimentBehavioralSummary.expressedFrustrations.length === 0 ? (
                        <li className="text-[#77758D]">None explicitly expressed.</li>
                      ) : (
                        activeReport.sentimentBehavioralSummary.expressedFrustrations.map(
                          (item, i) => <li key={i}>• {item}</li>
                        )
                      )}
                    </ul>
                  </div>

                  <div className="clay-card p-5 space-y-2">
                    <h4 className="font-display text-sm font-bold text-[#7865D9]">
                      Repeated Workarounds
                    </h4>
                    <ul className="space-y-1.5 text-[#25243A]">
                      {activeReport.sentimentBehavioralSummary.repeatedWorkarounds.length === 0 ? (
                        <li className="text-[#77758D]">No repeated workarounds observed.</li>
                      ) : (
                        activeReport.sentimentBehavioralSummary.repeatedWorkarounds.map(
                          (item, i) => <li key={i}>• {item}</li>
                        )
                      )}
                    </ul>
                  </div>

                  <div className="clay-card p-5 space-y-2">
                    <h4 className="font-display text-sm font-bold text-[#7A5210]">
                      Time-Consuming Activities
                    </h4>
                    <ul className="space-y-1.5 text-[#25243A]">
                      {activeReport.sentimentBehavioralSummary.timeConsumingActivities.length ===
                      0 ? (
                        <li className="text-[#77758D]">No explicit time costs recorded.</li>
                      ) : (
                        activeReport.sentimentBehavioralSummary.timeConsumingActivities.map(
                          (item, i) => <li key={i}>• {item}</li>
                        )
                      )}
                    </ul>
                  </div>

                  <div className="clay-card p-5 space-y-2">
                    <h4 className="font-display text-sm font-bold text-[#1F6B4E]">
                      Explicit Financial Impacts
                    </h4>
                    <ul className="space-y-1.5 text-[#25243A]">
                      {activeReport.sentimentBehavioralSummary.explicitFinancialImpacts.length ===
                      0 ? (
                        <li className="text-[#77758D]">
                          No verified financial spend or cost loss stated yet.
                        </li>
                      ) : (
                        activeReport.sentimentBehavioralSummary.explicitFinancialImpacts.map(
                          (item, i) => <li key={i}>• {item}</li>
                        )
                      )}
                    </ul>
                  </div>

                  <div className="clay-card p-5 space-y-2">
                    <h4 className="font-display text-sm font-bold text-[#25243A]">
                      Existing Tool Limitations &amp; Unmet Needs
                    </h4>
                    <ul className="space-y-1.5 text-[#25243A]">
                      {[
                        ...activeReport.sentimentBehavioralSummary.toolLimitations,
                        ...activeReport.sentimentBehavioralSummary.unmetNeeds,
                      ].length === 0 ? (
                        <li className="text-[#77758D]">None extracted.</li>
                      ) : (
                        [
                          ...activeReport.sentimentBehavioralSummary.toolLimitations,
                          ...activeReport.sentimentBehavioralSummary.unmetNeeds,
                        ].map((item, i) => <li key={i}>• {item}</li>)
                      )}
                    </ul>
                  </div>

                  <div className="clay-card p-5 space-y-2">
                    <h4 className="font-display text-sm font-bold text-[#7865D9]">
                      Genuine Interest vs Methodology Caveats
                    </h4>
                    <ul className="space-y-1.5 text-[#25243A]">
                      {activeReport.sentimentBehavioralSummary.genuineInterestSignals.map(
                        (item, i) => (
                          <li key={`gi-${i}`}>• [Signal] {item}</li>
                        )
                      )}
                      {activeReport.sentimentBehavioralSummary.methodologyCaveats.map(
                        (item, i) => (
                          <li key={`mc-${i}`} className="text-[#77758D]">
                            • [Caveat] {item}
                          </li>
                        )
                      )}
                    </ul>
                  </div>
                </section>

                {/* Contradictions */}
                <section className="space-y-3">
                  <div className="flex items-center gap-2">
                    <GitCompare className="h-5 w-5 text-[#7865D9]" aria-hidden="true" />
                    <h3 className="font-display text-lg font-bold text-[#25243A]">
                      Contradiction Detection ({activeReport.contradictions.length})
                    </h3>
                  </div>

                  {activeReport.contradictions.length === 0 ? (
                    <div className="clay-card p-6 text-xs text-[#77758D]">
                      No opposing participant statements across distinct interviews were detected in
                      this scope.
                    </div>
                  ) : (
                    <div className="space-y-4">
                      {activeReport.contradictions.map((c) => (
                        <article key={c.id} className="clay-card p-5 space-y-3">
                          <div className="space-y-1">
                            <h4 className="font-display text-sm font-bold text-[#25243A]">
                              {c.topic}
                            </h4>
                            <p className="text-xs text-[#77758D]">{c.description}</p>
                          </div>
                          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
                            <div className="clay-inset p-3.5 space-y-2">
                              <div className="flex items-center justify-between gap-2">
                                <strong className="text-[#25243A]">
                                  {c.sideA.participantLabel}
                                </strong>
                                {renderEvidenceChip(c.sideA.evidenceId)}
                              </div>
                              <p className="italic text-[#25243A]">
                                &ldquo;{c.sideA.statement}&rdquo;
                              </p>
                            </div>
                            <div className="clay-inset p-3.5 space-y-2">
                              <div className="flex items-center justify-between gap-2">
                                <strong className="text-[#25243A]">
                                  {c.sideB.participantLabel}
                                </strong>
                                {renderEvidenceChip(c.sideB.evidenceId)}
                              </div>
                              <p className="italic text-[#25243A]">
                                &ldquo;{c.sideB.statement}&rdquo;
                              </p>
                            </div>
                          </div>
                          <p className="text-xs text-[#7865D9] font-medium">
                            Implication: {c.implication}
                          </p>
                        </article>
                      ))}
                    </div>
                  )}
                </section>
              </div>
            )}

            {/* TAB 4: Assumption Mapping, Human Confirmation & Next Experiments */}
            {activeTab === 'assumptions' && (
              <div className="space-y-6">
                <section className="space-y-4">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <div>
                      <h3 className="font-display text-lg font-bold text-[#25243A]">
                        Validation Assumption Evaluations
                      </h3>
                      <p className="text-xs text-[#77758D]">
                        AI recommendations never modify your Validation Tracker automatically. Review
                        evidence and confirm status updates explicitly.
                      </p>
                    </div>
                    <Link
                      to="/app/validation"
                      className="text-xs font-semibold text-[#7865D9] hover:underline whitespace-nowrap"
                    >
                      Open Validation Tracker →
                    </Link>
                  </div>

                  {activeReport.assumptionEvaluations.length === 0 ? (
                    <div className="clay-card p-6 text-xs text-[#77758D]">
                      No Validation Tracker assumptions logged for this startup idea scope yet.
                    </div>
                  ) : (
                    <div className="space-y-4">
                      {activeReport.assumptionEvaluations.map((ae) => {
                        const liveItem =
                          db.validations.find((v) => v.id === ae.assumptionId) ?? null;
                        const audits = auditsByValidationId.get(ae.assumptionId) ?? [];

                        return (
                          <article key={ae.assumptionId} className="clay-card p-6 space-y-4">
                            <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-3">
                              <div className="space-y-1.5 flex-1">
                                <div className="flex flex-wrap items-center gap-2 text-xs">
                                  <span
                                    className={`rounded-lg px-2.5 py-0.5 font-semibold ${
                                      liveItem
                                        ? VALIDATION_BADGE[liveItem.status]
                                        : 'bg-[#EBEAF5] text-[#5D5B74]'
                                    }`}
                                  >
                                    Current Status: {liveItem?.status ?? 'Not found'}
                                  </span>
                                  <span className="text-[#77758D]">·</span>
                                  <span className="font-semibold text-[#7865D9]">
                                    AI Recommends: {ae.recommendedStatus}
                                  </span>
                                  <span className="text-[#77758D]">·</span>
                                  <span className="font-mono text-[#25243A] tabular-nums">
                                    {ae.supportPercentage}% support (
                                    {ae.supportingParticipants.length} support /{' '}
                                    {ae.contradictingParticipants.length} contradict /{' '}
                                    {ae.insufficientEvidenceParticipants.length} insufficient)
                                  </span>
                                </div>
                                <h4 className="font-display text-base font-bold text-[#25243A]">
                                  {ae.originalAssumption}
                                </h4>
                                <p className="text-xs text-[#77758D]">
                                  <strong className="text-[#25243A]">
                                    Original Hypothesis (Preserved):
                                  </strong>{' '}
                                  {ae.originalHypothesis}
                                </p>
                              </div>

                              {liveItem && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    setConfirmTarget({ validation: liveItem, evaluation: ae })
                                  }
                                  className="clay-btn-primary inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold whitespace-nowrap shrink-0"
                                >
                                  <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                                  <span>Review &amp; Confirm Status</span>
                                </button>
                              )}
                            </div>

                            <div className="grid grid-cols-1 lg:grid-cols-2 gap-3 text-xs">
                              <div className="clay-inset p-3.5 space-y-1">
                                <span className="font-semibold text-[#25243A]">
                                  AI Evidence Assessment
                                </span>
                                <p className="text-[#25243A] leading-relaxed">{ae.reasoning}</p>
                                <p className="text-[#77758D] pt-1">
                                  Threshold: {ae.hypothesisThreshold} ·{' '}
                                  <strong>
                                    {ae.thresholdMet ? 'Threshold met' : 'Threshold not yet met'}
                                  </strong>
                                </p>
                              </div>
                              <div className="clay-inset p-3.5 space-y-1">
                                <span className="font-semibold text-[#7A5210]">
                                  Missing Information &amp; Limitations
                                </span>
                                <ul className="space-y-1 text-[#77758D]">
                                  {ae.limitations.map((l, i) => (
                                    <li key={`lim-${i}`}>• {l}</li>
                                  ))}
                                  {ae.missingInformation.map((m, i) => (
                                    <li key={`mis-${i}`}>• Need: {m}</li>
                                  ))}
                                </ul>
                              </div>
                            </div>

                            {(ae.supportingEvidenceIds.length > 0 ||
                              ae.contradictoryEvidenceIds.length > 0) && (
                              <div className="flex flex-wrap items-center gap-2">
                                {ae.supportingEvidenceIds.map((evId) =>
                                  renderEvidenceChip(evId, 'Supports')
                                )}
                                {ae.contradictoryEvidenceIds.map((evId) =>
                                  renderEvidenceChip(evId, 'Contradicts')
                                )}
                              </div>
                            )}

                            {audits.length > 0 && (
                              <div className="clay-panel p-3.5 space-y-1.5 text-xs">
                                <span className="font-semibold text-[#1F6B4E]">
                                  Human Confirmation Audit Trail ({audits.length})
                                </span>
                                {audits.slice(0, 3).map((a) => (
                                  <p key={a.id} className="text-[#77758D]">
                                    <strong className="text-[#25243A]">
                                      {a.previousStatus} → {a.newStatus}
                                    </strong>{' '}
                                    confirmed by {a.confirmedBy} on{' '}
                                    {new Date(a.confirmedAt).toLocaleString()} — &ldquo;{a.reason}
                                    &rdquo;
                                  </p>
                                ))}
                              </div>
                            )}
                          </article>
                        );
                      })}
                    </div>
                  )}
                </section>

                {/* Unanswered Questions & Recommended Next Experiments */}
                <section className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                  <div className="lg:col-span-5 clay-card p-6 space-y-3 text-xs">
                    <h3 className="font-display text-base font-bold text-[#25243A]">
                      Missing Evidence &amp; Open Questions
                    </h3>
                    {activeReport.unansweredQuestions.length === 0 ? (
                      <p className="text-[#77758D]">No critical unanswered questions flagged.</p>
                    ) : (
                      <ul className="space-y-2 text-[#25243A]">
                        {activeReport.unansweredQuestions.map((q, idx) => (
                          <li key={idx} className="clay-inset px-3.5 py-2.5 leading-relaxed">
                            {q}
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>

                  <div className="lg:col-span-7 clay-card p-6 space-y-3 text-xs">
                    <h3 className="font-display text-base font-bold text-[#25243A]">
                      Recommended Next Discovery Experiments
                    </h3>
                    {activeReport.recommendedNextSteps.length === 0 ? (
                      <p className="text-[#77758D]">No follow-up experiments suggested yet.</p>
                    ) : (
                      <div className="space-y-3">
                        {activeReport.recommendedNextSteps.map((step, idx) => (
                          <div key={idx} className="clay-inset p-4 space-y-2">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <strong className="text-sm text-[#25243A]">{step.title}</strong>
                              <span className="font-semibold text-[#7865D9]">
                                {step.experimentType} · {step.targetSegment}
                              </span>
                            </div>
                            <p className="text-[#25243A] leading-relaxed">{step.reason}</p>
                            {step.questionsToAsk.length > 0 && (
                              <ul className="space-y-1 text-[#77758D] pt-1">
                                {step.questionsToAsk.map((q, qi) => (
                                  <li key={qi}>• Ask: {q}</li>
                                ))}
                              </ul>
                            )}
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </section>
              </div>
            )}

            {/* TAB 5: Traceable Evidence Explorer */}
            {activeTab === 'evidence' && (
              <section className="clay-card p-6 space-y-4">
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
                  <div>
                    <h3 className="font-display text-base font-bold text-[#25243A]">
                      Traceable Evidence Explorer ({filteredEvidence.length})
                    </h3>
                    <p className="text-xs text-[#77758D]">
                      Every insight links back to an exact interview question and stored response.
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2.5">
                    <select
                      aria-label="Filter evidence by classification"
                      value={evidenceClassFilter}
                      onChange={(e) =>
                        setEvidenceClassFilter(
                          e.target.value as 'all' | EvidenceClassification
                        )
                      }
                      className="clay-input px-3 py-2 text-xs"
                    >
                      <option value="all">All Classifications</option>
                      <option value="Supporting evidence">Supporting evidence</option>
                      <option value="Contradictory evidence">Contradictory evidence</option>
                      <option value="Neutral observation">Neutral observation</option>
                      <option value="Insufficient evidence">Insufficient evidence</option>
                    </select>
                    <div className="relative w-full sm:w-64">
                      <Search
                        className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-[#77758D]"
                        aria-hidden="true"
                      />
                      <input
                        type="search"
                        value={evidenceSearch}
                        onChange={(e) => setEvidenceSearch(e.target.value)}
                        placeholder="Search quotes, participants, IDs..."
                        className="clay-input w-full pl-9 pr-3 py-2 text-xs"
                      />
                    </div>
                  </div>
                </div>

                {filteredEvidence.length === 0 ? (
                  <p className="clay-inset p-4 text-xs text-[#77758D]">
                    No verified evidence items match the current search or classification filter.
                  </p>
                ) : (
                  <div className="space-y-3">
                    {filteredEvidence.map((ev) => (
                      <div
                        key={ev.evidenceId}
                        className="clay-panel p-4 flex flex-col md:flex-row md:items-center justify-between gap-4 text-xs"
                      >
                        <div className="space-y-1.5 flex-1 min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-mono font-bold text-[#7865D9]">
                              {ev.evidenceId}
                            </span>
                            <span className="text-[#77758D]">·</span>
                            <strong className="text-[#25243A]">{ev.participantLabel}</strong>
                            <span className="text-[#77758D]">({ev.participantSegment})</span>
                            <span className="text-[#77758D]">·</span>
                            <span className="font-semibold text-[#1F6B4E]">
                              {ev.classification}
                            </span>
                            <span className="text-[#77758D]">·</span>
                            <span className="text-[#77758D]">{ev.sentimentOrSignal}</span>
                          </div>
                          <p className="text-[#77758D] truncate">
                            Question: {ev.originalQuestion}
                          </p>
                          <p className="text-[#25243A] italic leading-relaxed">
                            &ldquo;{ev.supportingQuotation}&rdquo;
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => setInspectedEvidence(ev)}
                          className="clay-btn-secondary px-3.5 py-2 font-semibold text-xs whitespace-nowrap shrink-0"
                        >
                          Inspect Full Response
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </section>
            )}

            {/* TAB 6: Exportable Report Preview */}
            {activeTab === 'export' && (
              <div className="space-y-4">
                <div className="clay-card p-4 flex flex-wrap items-center justify-between gap-3">
                  <span className="text-xs text-[#77758D]">
                    Full printable Interview Insights Report preview (PDF &amp; Markdown ready).
                  </span>
                  <div className="flex items-center gap-2.5">
                    <button
                      type="button"
                      onClick={() => window.print()}
                      className="clay-btn-primary inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold"
                    >
                      <Printer className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Print / Save as PDF</span>
                    </button>
                    <button
                      type="button"
                      onClick={handleDownloadMarkdown}
                      className="clay-btn-secondary inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold"
                    >
                      <Download className="h-3.5 w-3.5 text-[#7865D9]" aria-hidden="true" />
                      <span>Download Markdown</span>
                    </button>
                  </div>
                </div>
                <InsightsPrintSheet report={activeReport} evidenceById={evidenceById} />
              </div>
            )}
          </div>
        )}
      </div>

      {/* Always render clean print-only sheet when printing from any tab */}
      {activeReport && activeTab !== 'export' && (
        <div className="hidden print:block">
          <InsightsPrintSheet report={activeReport} evidenceById={evidenceById} />
        </div>
      )}

      {/* Modals */}
      <EvidenceDrawerModal
        evidence={inspectedEvidence}
        report={activeReport}
        onClose={() => setInspectedEvidence(null)}
      />

      <AssumptionConfirmationModal
        open={Boolean(confirmTarget)}
        validationItem={confirmTarget?.validation ?? null}
        evaluation={confirmTarget?.evaluation ?? null}
        evidenceById={evidenceById}
        confirmerLabel={confirmerLabel}
        onClose={() => setConfirmTarget(null)}
        onConfirm={({ newStatus, reason }) => {
          if (!confirmTarget) return;
          confirmValidationStatusChange({
            validationId: confirmTarget.validation.id,
            newStatus,
            recommendedByAi: confirmTarget.evaluation?.recommendedStatus ?? null,
            reason,
            supportingEvidenceIds: confirmTarget.evaluation?.supportingEvidenceIds ?? [],
            contradictoryEvidenceIds: confirmTarget.evaluation?.contradictoryEvidenceIds ?? [],
            insightReportId: activeReport?.id,
          });
          notify(`Confirmed status "${newStatus}" and logged audit entry.`);
          setConfirmTarget(null);
        }}
      />

      <ConfirmModal
        open={Boolean(deleteReportTarget)}
        title="Delete saved interview analysis?"
        description={
          deleteReportTarget
            ? `Delete the analysis snapshot for "${deleteReportTarget.scopeLabel}" generated on ${new Date(
                deleteReportTarget.generatedAt
              ).toLocaleString()}? Your underlying interview records will remain untouched.`
            : ''
        }
        confirmLabel="Delete Snapshot"
        onCancel={() => setDeleteReportTarget(null)}
        onConfirm={() => {
          if (deleteReportTarget) {
            deleteInterviewInsightsReport(deleteReportTarget.id);
            notify('Interview analysis snapshot deleted.');
            setDeleteReportTarget(null);
          }
        }}
      />
    </motion.div>
  );
}
