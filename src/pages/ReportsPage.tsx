import {
  AlertTriangle,
  Award,
  BrainCircuit,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Download,
  FileText,
  FlaskConical,
  HelpCircle,
  Loader2,
  Printer,
  RefreshCw,
  ShieldAlert,
  Sparkles,
  Users,
} from 'lucide-react';
import { motion } from 'motion/react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ActiveIdeaBanner } from '../components/common/ActiveIdeaBanner';
import { EmptyState } from '../components/common/EmptyState';
import { useValidator } from '../context/ValidatorContext';
import { synthesizeValidationReportWithAI } from '../services/analysisService';
import {
  buildFinalReportMarkdown,
  downloadTextFile,
  resolveFinalReportSections,
} from '../services/reportService';
import type { FinalValidationVerdictStatus } from '../types/validator';

type ProvenanceType = 'founder' | 'evidence' | 'insights' | 'ai';

function ProvenanceTag({ type, label }: { type: ProvenanceType; label: string }) {
  const styles: Record<ProvenanceType, string> = {
    founder:
      'bg-[#A69AEF]/20 text-[#5D4BC4] dark:bg-[#A99AF5]/20 dark:text-[#C5B9FF]',
    evidence:
      'bg-[#70B99A]/20 text-[#1F6B4E] dark:bg-[#70B99A]/20 dark:text-[#70B99A]',
    insights:
      'bg-[#B9D9F5]/35 text-[#275A8C] dark:bg-[#8CB8EF]/20 dark:text-[#8CB8EF]',
    ai: 'bg-[#E9B96D]/25 text-[#7A5210] dark:bg-[#E9B96D]/20 dark:text-[#E9B96D]',
  };

  return (
    <span className={`rounded-lg px-2.5 py-0.5 text-[11px] font-semibold ${styles[type]}`}>
      {label}
    </span>
  );
}

function verdictStyle(status: FinalValidationVerdictStatus | string): {
  badge: string;
  bar: string;
} {
  if (
    status === 'Very Strong Validation Evidence' ||
    status === 'Strong Validation Evidence' ||
    status === 'Promising'
  ) {
    return {
      badge: 'bg-[#70B99A]/20 text-[#1F6B4E] dark:text-[#70B99A]',
      bar: 'bg-[#70B99A]',
    };
  }
  if (status === 'Some Promising Evidence') {
    return {
      badge: 'bg-[#B9D9F5]/40 text-[#275A8C] dark:bg-[#8CB8EF]/20 dark:text-[#8CB8EF]',
      bar: 'bg-[#7865D9]',
    };
  }
  if (status === 'Needs More Validation') {
    return {
      badge: 'bg-[#E9B96D]/25 text-[#7A5210] dark:text-[#E9B96D]',
      bar: 'bg-[#E9B96D]',
    };
  }
  return {
    badge: 'bg-rose-500/15 text-rose-700 dark:text-rose-300',
    bar: 'bg-rose-500',
  };
}

function BulletList({
  items,
  emptyText = 'None recorded yet.',
  textClass = 'text-[#25243A] dark:text-[#F3F0FF]',
}: {
  items: string[];
  emptyText?: string;
  textClass?: string;
}) {
  if (items.length === 0) {
    return <p className="text-xs text-[#77758D] dark:text-[#B0ADC5]">{emptyText}</p>;
  }
  return (
    <ul className={`space-y-1.5 text-xs list-disc pl-4 ${textClass}`}>
      {items.map((item, idx) => (
        <li key={idx} className="leading-relaxed">
          {item}
        </li>
      ))}
    </ul>
  );
}

export function ReportsPage() {
  const navigate = useNavigate();
  const {
    db,
    activeIdea,
    getCanvasForIdea,
    saveReportSnapshot,
    getAuthHeaders,
    notify,
  } = useValidator();

  const [isSynthesizing, setIsSynthesizing] = useState(false);
  const [reportError, setReportError] = useState<string | null>(null);
  const [reportSuccess, setReportSuccess] = useState<string | null>(null);
  const [selectedReportId, setSelectedReportId] = useState<string>('');
  const [showAllTranscripts, setShowAllTranscripts] = useState(false);
  const [showScoreMethodology, setShowScoreMethodology] = useState(false);
  const isGeneratingRef = useRef(false);

  const reportData = useMemo(() => {
    if (!activeIdea) return null;
    const analysis = db.analyses.find((a) => a.ideaId === activeIdea.id) ?? null;
    const canvas = getCanvasForIdea(activeIdea);
    const competitors = db.competitors.filter((c) => c.ideaId === activeIdea.id);
    const questions = db.questions.filter((q) => q.ideaId === activeIdea.id);
    const interviews = db.interviews.filter((s) => s.ideaId === activeIdea.id);
    const validations = db.validations.filter((v) => v.ideaId === activeIdea.id);

    const completedInterviews = interviews.filter((i) => i.status === 'Completed');
    const plannedInterviews = interviews.filter((i) => i.status === 'Planned');
    const supported = validations.filter((v) => v.status === 'Supported by evidence');
    const challenged = validations.filter((v) => v.status === 'Challenged by evidence');
    const unresolved = validations.filter(
      (v) => v.status === 'Not tested' || v.status === 'Testing'
    );

    const savedReports = (db.reports ?? []).filter((r) => r.ideaId === activeIdea.id);
    const latestInterviewInsights =
      (db.interviewInsights ?? []).find(
        (r) => r.ideaId === activeIdea.id || r.ideaId === 'all'
      ) ?? null;

    return {
      analysis,
      canvas,
      competitors,
      questions,
      interviews,
      completedInterviews,
      plannedInterviews,
      validations,
      supported,
      challenged,
      unresolved,
      savedReports,
      latestInterviewInsights,
    };
  }, [activeIdea, db, getCanvasForIdea]);

  useEffect(() => {
    setReportError(null);
    setReportSuccess(null);
  }, [activeIdea?.id]);

  useEffect(() => {
    if (!reportData) {
      setSelectedReportId('');
      return;
    }
    const stillExists = reportData.savedReports.some((r) => r.id === selectedReportId);
    if (!stillExists) {
      setSelectedReportId(reportData.savedReports[0]?.id ?? '');
    }
  }, [reportData, selectedReportId]);

  const activeReportSnapshot = useMemo(() => {
    if (!reportData || reportData.savedReports.length === 0) return null;
    return (
      reportData.savedReports.find((r) => r.id === selectedReportId) ??
      reportData.savedReports[0] ??
      null
    );
  }, [reportData, selectedReportId]);

  const sections = useMemo(() => {
    if (!activeIdea || !reportData) return null;
    return resolveFinalReportSections({
      idea: activeIdea,
      analysis: reportData.analysis,
      canvas: reportData.canvas,
      competitors: reportData.competitors,
      questions: reportData.questions,
      interviews: reportData.interviews,
      validations: reportData.validations,
      interviewInsights: reportData.latestInterviewInsights,
      reportSnapshot: activeReportSnapshot,
    });
  }, [activeIdea, reportData, activeReportSnapshot]);

  const questionById = useMemo(
    () => new Map((reportData?.questions ?? []).map((q) => [q.id, q])),
    [reportData?.questions]
  );

  const handleDownloadMarkdown = () => {
    if (!activeIdea || !reportData) return;
    const md = buildFinalReportMarkdown({
      idea: activeIdea,
      analysis: reportData.analysis,
      canvas: reportData.canvas,
      competitors: reportData.competitors,
      questions: reportData.questions,
      interviews: reportData.interviews,
      validations: reportData.validations,
      interviewInsights: reportData.latestInterviewInsights,
      reportSnapshot: activeReportSnapshot,
    });
    const slug = activeIdea.name.toLowerCase().replace(/[^a-z0-9]+/g, '-');
    downloadTextFile(`${slug}-validation-report.md`, md, 'text/markdown');
    notify('Final Validation Report downloaded as Markdown.');
  };

  const handleSynthesizeAi = async () => {
    if (!activeIdea || !reportData || isGeneratingRef.current) return;
    isGeneratingRef.current = true;
    setIsSynthesizing(true);
    setReportError(null);
    setReportSuccess(null);
    try {
      const headers = await getAuthHeaders();
      const snapshot = await synthesizeValidationReportWithAI(
        {
          idea: activeIdea,
          canvas: reportData.canvas,
          analysis: reportData.analysis,
          competitors: reportData.competitors,
          competitorsCount: reportData.competitors.length,
          questions: reportData.questions,
          completedInterviews: reportData.completedInterviews,
          plannedInterviewsCount: reportData.plannedInterviews.length,
          validations: reportData.validations,
          interviewInsights: reportData.latestInterviewInsights,
        },
        headers
      );
      saveReportSnapshot(snapshot);
      setSelectedReportId(snapshot.id);
      const successMsg = 'Your final validation report has been generated and saved.';
      setReportSuccess(successMsg);
      notify(successMsg);
    } catch (err) {
      const rawMsg =
        err instanceof Error ? err.message.trim() : '';
      const msg =
        !rawMsg || rawMsg.startsWith('{')
          ? 'AI service is temporarily busy. Please try again shortly.'
          : rawMsg;
      setReportError(msg);
      notify(msg, 'error');
    } finally {
      isGeneratingRef.current = false;
      setIsSynthesizing(false);
    }
  };

  if (!activeIdea || !reportData || !sections) {
    return (
      <div className="space-y-6">
        <ActiveIdeaBanner subtitle="Compile founder inputs, interview evidence, validation experiments, and AI insights into a printable 11-section startup report." />
        <EmptyState
          icon={FileText}
          title="Select or create a startup idea first"
          description="Create or choose an active startup idea to generate your comprehensive 11-section Final Validation Report."
          actionLabel="Create New Idea"
          onAction={() => navigate('/app/new-idea')}
        />
      </div>
    );
  }

  const vStyle = verdictStyle(sections.verdict.status);
  const transcriptsToRender = showAllTranscripts
    ? reportData.completedInterviews
    : reportData.completedInterviews.slice(0, 4);

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.2 }}
      className="space-y-6"
    >
      <div className="no-print space-y-4">
        <ActiveIdeaBanner subtitle="Compile founder inputs, customer interviews, validation tests, competitor research, and AI synthesis into an 11-section decision brief." />

        <section className="clay-card px-6 py-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-[#A69AEF]/25 text-[#5D4BC4] dark:text-[#A99AF5]">
              <FileText className="h-5 w-5" aria-hidden="true" />
            </span>
            <div>
              <h2 className="font-display text-base font-bold text-[#25243A] dark:text-[#F3F0FF]">
                Final Validation Report
              </h2>
              <p className="text-xs text-[#77758D] dark:text-[#B0ADC5]">
                {activeReportSnapshot
                  ? `Showing saved report from ${new Date(activeReportSnapshot.generatedAt).toLocaleString()} (${activeReportSnapshot.evidenceStrength})`
                  : 'Baseline compiled from workspace records. Generate a Final Report for full Gemini AI synthesis.'}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {reportData.savedReports.length > 0 && (
              <label className="inline-flex items-center gap-1.5 text-xs text-[#77758D] dark:text-[#B0ADC5]">
                <span className="sr-only">Select saved report</span>
                <select
                  aria-label="Select saved report"
                  value={activeReportSnapshot?.id ?? ''}
                  onChange={(e) => setSelectedReportId(e.target.value)}
                  className="clay-inset px-3 py-2 text-xs font-medium text-[#25243A] dark:text-[#F3F0FF]"
                >
                  {reportData.savedReports.map((rep, idx) => (
                    <option key={rep.id} value={rep.id}>
                      {idx === 0 ? 'Latest: ' : 'Saved: '}
                      {new Date(rep.generatedAt).toLocaleDateString()} · {rep.evidenceStrength}
                    </option>
                  ))}
                </select>
              </label>
            )}

            <Link
              to="/app/interview-insights"
              className="clay-btn-secondary inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold whitespace-nowrap"
            >
              <BrainCircuit className="h-4 w-4 text-[#7865D9] dark:text-[#A99AF5]" aria-hidden="true" />
              <span>Interview Insights</span>
            </Link>

            <button
              type="button"
              disabled={isSynthesizing}
              onClick={handleSynthesizeAi}
              className="clay-btn-primary inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold whitespace-nowrap disabled:opacity-60"
            >
              {isSynthesizing ? (
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              ) : activeReportSnapshot ? (
                <RefreshCw className="h-4 w-4" aria-hidden="true" />
              ) : (
                <Sparkles className="h-4 w-4" aria-hidden="true" />
              )}
              <span>
                {isSynthesizing
                  ? 'Generating your final validation report...'
                  : activeReportSnapshot
                    ? 'Regenerate Report'
                    : 'Generate Final Report'}
              </span>
            </button>

            <button
              type="button"
              onClick={() => window.print()}
              className="clay-btn-secondary inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold whitespace-nowrap"
            >
              <Printer className="h-4 w-4" aria-hidden="true" />
              <span>Print / Save as PDF</span>
            </button>

            <button
              type="button"
              onClick={handleDownloadMarkdown}
              className="clay-btn-secondary inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold whitespace-nowrap"
            >
              <Download className="h-4 w-4" aria-hidden="true" />
              <span>Download Markdown</span>
            </button>
          </div>
        </section>

        {isSynthesizing && (
          <div
            role="status"
            aria-live="polite"
            className="clay-panel px-5 py-3.5 flex items-center gap-3 text-xs text-[#25243A] dark:text-[#F3F0FF]"
          >
            <Loader2 className="h-4 w-4 animate-spin text-[#7865D9] shrink-0" aria-hidden="true" />
            <span>Generating your final validation report...</span>
          </div>
        )}

        {reportSuccess && !isSynthesizing && !reportError && (
          <div
            role="status"
            aria-live="polite"
            className="clay-panel px-5 py-3.5 flex items-center gap-2.5 text-xs text-[#1F6B4E] dark:text-[#70B99A]"
          >
            <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{reportSuccess}</span>
          </div>
        )}

        {reportError && (
          <div
            role="alert"
            className="clay-panel border border-rose-500/35 px-5 py-3.5 flex flex-wrap items-center justify-between gap-3 text-xs text-rose-800 dark:text-rose-200"
          >
            <div className="flex items-center gap-2.5">
              <AlertTriangle className="h-4 w-4 shrink-0 text-rose-600 dark:text-rose-300" aria-hidden="true" />
              <span>{reportError}</span>
            </div>
            <button
              type="button"
              disabled={isSynthesizing}
              onClick={handleSynthesizeAi}
              className="clay-btn-secondary px-3 py-1.5 text-xs font-semibold disabled:opacity-60"
            >
              Retry
            </button>
          </div>
        )}

        {!activeReportSnapshot && !isSynthesizing && (
          <div className="clay-panel px-5 py-3.5 flex flex-wrap items-center justify-between gap-3 text-xs text-[#25243A] dark:text-[#F3F0FF]">
            <span>
              No AI Final Report snapshot has been saved for <strong>{activeIdea.name}</strong> yet.
              The preview below uses your logged records—click <strong>Generate Final Report</strong>{' '}
              to create and save an AI-synthesized assessment.
            </span>
          </div>
        )}
      </div>

      <article className="clay-card print-only-sheet p-6 sm:p-10 space-y-8">
        {/* Report Header */}
        <header className="border-b border-[#7865D9]/15 pb-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#77758D] dark:text-[#B0ADC5]">
            <span className="font-semibold text-[#7865D9] dark:text-[#A99AF5]">
              Startup Idea Validator · 11-Section Evidence-Based Final Report
            </span>
            <span>
              {activeReportSnapshot
                ? `Generated ${new Date(activeReportSnapshot.generatedAt).toLocaleString()}`
                : `Live Workspace Preview · ${new Date().toLocaleDateString()}`}
            </span>
          </div>

          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div className="space-y-1.5">
              <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#25243A] dark:text-[#F3F0FF]">
                {activeIdea.name}
              </h1>
              <div className="flex flex-wrap items-center gap-2 text-xs text-[#77758D] dark:text-[#B0ADC5]">
                <span>{activeIdea.industry}</span>
                <span aria-hidden="true">·</span>
                <span>Market: {activeIdea.geographicMarket || 'Not specified'}</span>
                <span aria-hidden="true">·</span>
                <span>{reportData.completedInterviews.length} Completed Interviews</span>
                <span aria-hidden="true">·</span>
                <span>
                  {reportData.supported.length} Supported / {reportData.challenged.length} Challenged
                </span>
                <span aria-hidden="true">·</span>
                <span>{reportData.competitors.length} Competitors</span>
              </div>
            </div>

            <div className="clay-inset px-4 py-2.5 flex items-center gap-3 shrink-0">
              <div className="text-right">
                <div className="text-[11px] font-semibold text-[#77758D] dark:text-[#B0ADC5]">
                  Validation Score
                </div>
                <div className="font-display text-xl font-bold tabular-nums text-[#25243A] dark:text-[#F3F0FF]">
                  {sections.verdict.validationScore}
                  <span className="text-xs font-normal text-[#77758D] dark:text-[#B0ADC5]">/100</span>
                </div>
              </div>
              <span className={`rounded-lg px-2.5 py-1 text-xs font-semibold ${vStyle.badge}`}>
                {sections.verdict.status}
              </span>
            </div>
          </div>

          <div className="clay-inset px-4 py-3 flex items-start gap-2.5 text-xs text-[#25243A] dark:text-[#F3F0FF]">
            <ShieldAlert className="h-4 w-4 text-[#7865D9] dark:text-[#A99AF5] shrink-0 mt-0.5" aria-hidden="true" />
            <span>
              <strong>Evidence Provenance Notice:</strong> Every section distinguishes between{' '}
              <em>Founder Input</em>, <em>User-Collected Evidence</em> (saved interviews &amp; tests),{' '}
              <em>AI Interview Insights</em>, and <em>AI Analysis / Estimates</em>. Never interpret AI
              estimates as proof of customer demand.
            </span>
          </div>
        </header>

        {/* A. Executive Summary */}
        <section className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-display text-base font-bold text-[#25243A] dark:text-[#F3F0FF]">
              A. Executive Summary
            </h2>
            <ProvenanceTag type="founder" label="Founder Input + AI Synthesis" />
          </div>
          <div className="clay-panel p-5 space-y-4 text-xs">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <div className="clay-inset p-3.5 space-y-1">
                <div className="font-semibold text-[#77758D] dark:text-[#B0ADC5]">Startup Name &amp; Idea</div>
                <p className="text-sm font-semibold text-[#25243A] dark:text-[#F3F0FF]">
                  {sections.executiveSummary.startupName}
                </p>
                <p className="text-[#25243A] dark:text-[#F3F0FF] leading-relaxed">
                  {sections.executiveSummary.startupIdea}
                </p>
              </div>
              <div className="clay-inset p-3.5 space-y-1">
                <div className="font-semibold text-[#77758D] dark:text-[#B0ADC5]">Target Customers</div>
                <p className="text-[#25243A] dark:text-[#F3F0FF] leading-relaxed">
                  {sections.executiveSummary.targetCustomers}
                </p>
              </div>
              <div className="clay-inset p-3.5 space-y-1">
                <div className="font-semibold text-[#77758D] dark:text-[#B0ADC5]">Problem Being Solved</div>
                <p className="text-[#25243A] dark:text-[#F3F0FF] leading-relaxed">
                  {sections.executiveSummary.problemBeingSolved}
                </p>
              </div>
              <div className="clay-inset p-3.5 space-y-1">
                <div className="font-semibold text-[#77758D] dark:text-[#B0ADC5]">Proposed Solution</div>
                <p className="text-[#25243A] dark:text-[#F3F0FF] leading-relaxed">
                  {sections.executiveSummary.proposedSolution}
                </p>
              </div>
            </div>
            <div className="clay-inset p-4 space-y-1">
              <div className="flex items-center justify-between gap-2">
                <span className="font-semibold text-[#5D4BC4] dark:text-[#A99AF5]">
                  Overall Assessment
                </span>
                <span className="text-[11px] font-semibold text-[#77758D] dark:text-[#B0ADC5]">
                  Evidence Signal: {activeReportSnapshot?.evidenceStrength || 'Early / Unverified'}
                </span>
              </div>
              <p className="text-sm text-[#25243A] dark:text-[#F3F0FF] leading-relaxed">
                {sections.executiveSummary.overallAssessment}
              </p>
            </div>
          </div>
        </section>

        {/* B. Problem Validation */}
        <section className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-display text-base font-bold text-[#25243A] dark:text-[#F3F0FF]">
              B. Problem Validation
            </h2>
            <ProvenanceTag type="evidence" label="Founder Input + User-Collected Evidence" />
          </div>
          <div className="clay-inset p-5 space-y-4 text-xs">
            <div>
              <div className="font-semibold text-[#77758D] dark:text-[#B0ADC5] mb-1">Problem Description</div>
              <p className="text-sm text-[#25243A] dark:text-[#F3F0FF] leading-relaxed">
                {sections.problemValidation.problemDescription}
              </p>
            </div>
            <div className="clay-panel p-3.5 space-y-1">
              <div className="font-semibold text-[#5D4BC4] dark:text-[#A99AF5]">
                Does the Problem Appear Significant?
              </div>
              <p className="text-[#25243A] dark:text-[#F3F0FF] leading-relaxed">
                {sections.problemValidation.isProblemSignificant}
              </p>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              <div className="clay-panel p-3.5 space-y-2">
                <div className="font-semibold text-[#25243A] dark:text-[#F3F0FF]">Customer Pain Points</div>
                <BulletList items={sections.problemValidation.customerPainPoints} />
              </div>
              <div className="clay-panel p-3.5 space-y-2">
                <div className="font-semibold text-[#1F6B4E] dark:text-[#70B99A]">
                  Interview &amp; Canvas Evidence
                </div>
                <BulletList items={sections.problemValidation.interviewEvidenceSummary} />
              </div>
              <div className="clay-panel p-3.5 space-y-2">
                <div className="font-semibold text-[#7A5210] dark:text-[#E9B96D]">
                  Remaining Assumptions
                </div>
                <BulletList items={sections.problemValidation.remainingAssumptions} />
              </div>
            </div>
          </div>
        </section>

        {/* C. Solution Analysis */}
        <section className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-display text-base font-bold text-[#25243A] dark:text-[#F3F0FF]">
              C. Solution Analysis
            </h2>
            <ProvenanceTag type="ai" label="Solution Hypothesis + AI Critique" />
          </div>
          <div className="clay-inset p-5 space-y-4 text-xs">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <div className="clay-panel p-3.5 space-y-1">
                <div className="font-semibold text-[#77758D] dark:text-[#B0ADC5]">Proposed Solution</div>
                <p className="text-[#25243A] dark:text-[#F3F0FF] leading-relaxed">
                  {sections.solutionAnalysis.proposedSolution}
                </p>
              </div>
              <div className="clay-panel p-3.5 space-y-1">
                <div className="font-semibold text-[#77758D] dark:text-[#B0ADC5]">How It Solves the Problem</div>
                <p className="text-[#25243A] dark:text-[#F3F0FF] leading-relaxed">
                  {sections.solutionAnalysis.howItSolvesProblem}
                </p>
              </div>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              <div className="clay-panel p-3.5 space-y-2">
                <div className="font-semibold text-[#5D4BC4] dark:text-[#A99AF5]">Main Features</div>
                <BulletList items={sections.solutionAnalysis.mainFeatures} />
              </div>
              <div className="clay-panel p-3.5 space-y-2">
                <div className="font-semibold text-[#1F6B4E] dark:text-[#70B99A]">Expected Benefits</div>
                <BulletList items={sections.solutionAnalysis.benefits} />
              </div>
              <div className="clay-panel p-3.5 space-y-2">
                <div className="font-semibold text-rose-700 dark:text-rose-300">Known Limitations</div>
                <BulletList items={sections.solutionAnalysis.limitations} />
              </div>
            </div>
          </div>
        </section>

        {/* D. Customer Interview Analysis */}
        <section className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-display text-base font-bold text-[#25243A] dark:text-[#F3F0FF]">
              D. Customer Interview Analysis
            </h2>
            <ProvenanceTag
              type="evidence"
              label={`${reportData.completedInterviews.length} Completed · ${reportData.plannedInterviews.length} Planned · User Evidence`}
            />
          </div>
          <div className="clay-inset p-5 space-y-4 text-xs">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="clay-panel p-3.5">
                <div className="flex items-center gap-1.5 text-[#77758D] dark:text-[#B0ADC5] font-semibold">
                  <Users className="h-3.5 w-3.5 text-[#7865D9]" aria-hidden="true" />
                  <span>Interviews Conducted</span>
                </div>
                <div className="font-display text-lg font-bold text-[#25243A] dark:text-[#F3F0FF] mt-1 tabular-nums">
                  {reportData.completedInterviews.length} completed{' '}
                  <span className="text-xs font-normal text-[#77758D] dark:text-[#B0ADC5]">
                    / {reportData.plannedInterviews.length} planned
                  </span>
                </div>
              </div>
              <div className="clay-panel p-3.5 sm:col-span-2">
                <div className="font-semibold text-[#77758D] dark:text-[#B0ADC5]">
                  Customer Interest Level
                </div>
                <p className="text-sm font-medium text-[#25243A] dark:text-[#F3F0FF] mt-1">
                  {sections.customerInterviewAnalysis.customerInterestLevel}
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <div className="clay-panel p-3.5 space-y-2">
                <div className="font-semibold text-[#25243A] dark:text-[#F3F0FF]">Common Pain Points</div>
                <BulletList items={sections.customerInterviewAnalysis.commonPainPoints} />
              </div>
              <div className="clay-panel p-3.5 space-y-2">
                <div className="font-semibold text-[#5D4BC4] dark:text-[#A99AF5]">Repeated Patterns</div>
                <BulletList items={sections.customerInterviewAnalysis.repeatedPatterns} />
              </div>
              <div className="clay-panel p-3.5 space-y-2">
                <div className="font-semibold text-[#1F6B4E] dark:text-[#70B99A]">Positive Feedback</div>
                <BulletList items={sections.customerInterviewAnalysis.positiveFeedback} />
              </div>
              <div className="clay-panel p-3.5 space-y-2">
                <div className="font-semibold text-rose-700 dark:text-rose-300">
                  Negative Feedback &amp; Friction
                </div>
                <BulletList items={sections.customerInterviewAnalysis.negativeFeedback} />
              </div>
            </div>

            {/* Real Saved Interview Transcripts & Questions */}
            <div className="space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="font-display text-sm font-semibold text-[#25243A] dark:text-[#F3F0FF]">
                  Actual Saved Interview Questions &amp; Participant Responses
                </h3>
                <span className="text-[11px] text-[#77758D] dark:text-[#B0ADC5]">
                  {reportData.questions.length} script question(s) · Real participant records only
                </span>
              </div>

              {reportData.completedInterviews.length === 0 ? (
                <div className="clay-panel p-4 text-xs text-[#77758D] dark:text-[#B0ADC5]">
                  No completed customer interviews logged yet. Record interviews on the Interviews
                  page to populate participant quotes and responses here.
                </div>
              ) : (
                <div className="space-y-2.5">
                  {transcriptsToRender.map((session) => {
                    const answeredPairs = Object.entries(session.responses ?? {}).filter(([, ans]) =>
                      Boolean(ans?.trim())
                    );
                    return (
                      <div key={session.id} className="clay-panel p-4 space-y-2">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <strong className="text-sm text-[#25243A] dark:text-[#F3F0FF]">
                            {session.participantLabel}
                          </strong>
                          <span className="text-[11px] font-medium text-[#77758D] dark:text-[#B0ADC5]">
                            {session.participantSegment || 'General Segment'} ·{' '}
                            {session.scheduledDate || 'No date'}
                          </span>
                        </div>
                        {session.notes && (
                          <p className="text-xs text-[#25243A] dark:text-[#F3F0FF]">
                            <strong>Session Notes:</strong> {session.notes}
                          </p>
                        )}
                        {answeredPairs.length > 0 ? (
                          <div className="space-y-1.5 pt-1 border-t border-[#7865D9]/15">
                            {answeredPairs.map(([qId, ans]) => {
                              const q = questionById.get(qId);
                              return (
                                <div key={qId} className="text-xs space-y-0.5">
                                  <div className="font-semibold text-[#5D4BC4] dark:text-[#A99AF5]">
                                    Q{q ? ` [${q.theme}]` : ''}: {q?.question || 'Interview Question'}
                                  </div>
                                  <div className="text-[#25243A] dark:text-[#F3F0FF] pl-3">
                                    {ans}
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        ) : (
                          <p className="text-[11px] text-[#77758D] dark:text-[#B0ADC5]">
                            No per-question answers logged for this session.
                          </p>
                        )}
                      </div>
                    );
                  })}

                  {reportData.completedInterviews.length > 4 && (
                    <button
                      type="button"
                      onClick={() => setShowAllTranscripts((p) => !p)}
                      className="no-print clay-btn-secondary inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold"
                    >
                      {showAllTranscripts ? (
                        <>
                          <ChevronUp className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Show fewer transcripts</span>
                        </>
                      ) : (
                        <>
                          <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>
                            Show all {reportData.completedInterviews.length} completed interviews
                          </span>
                        </>
                      )}
                    </button>
                  )}
                </div>
              )}
            </div>
          </div>
        </section>

        {/* E. Validation Tracker Analysis */}
        <section className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-display text-base font-bold text-[#25243A] dark:text-[#F3F0FF]">
              E. Validation Tracker Analysis
            </h2>
            <ProvenanceTag type="evidence" label="User-Collected Experiment Records" />
          </div>
          <div className="clay-inset p-5 space-y-4 text-xs">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div className="clay-panel p-3.5">
                <div className="text-[#77758D] dark:text-[#B0ADC5] font-semibold">Total Tests</div>
                <div className="font-display text-lg font-bold text-[#25243A] dark:text-[#F3F0FF] tabular-nums mt-0.5">
                  {reportData.validations.length}
                </div>
              </div>
              <div className="clay-panel p-3.5">
                <div className="text-[#1F6B4E] dark:text-[#70B99A] font-semibold">Supported</div>
                <div className="font-display text-lg font-bold text-[#1F6B4E] dark:text-[#70B99A] tabular-nums mt-0.5">
                  {reportData.supported.length}
                </div>
              </div>
              <div className="clay-panel p-3.5">
                <div className="text-rose-700 dark:text-rose-300 font-semibold">Challenged</div>
                <div className="font-display text-lg font-bold text-rose-700 dark:text-rose-300 tabular-nums mt-0.5">
                  {reportData.challenged.length}
                </div>
              </div>
              <div className="clay-panel p-3.5">
                <div className="text-[#7A5210] dark:text-[#E9B96D] font-semibold">Pending / Untested</div>
                <div className="font-display text-lg font-bold text-[#7A5210] dark:text-[#E9B96D] tabular-nums mt-0.5">
                  {reportData.unresolved.length}
                </div>
              </div>
            </div>

            <div className="clay-panel p-3.5 flex items-start gap-2.5">
              <FlaskConical className="h-4 w-4 text-[#7865D9] dark:text-[#A99AF5] shrink-0 mt-0.5" aria-hidden="true" />
              <p className="text-[#25243A] dark:text-[#F3F0FF] leading-relaxed">
                {sections.validationTrackerAnalysis.resultsAndObservationsSummary}
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              <div className="clay-panel p-3.5 space-y-2">
                <div className="font-semibold text-[#1F6B4E] dark:text-[#70B99A]">
                  Validated Assumptions
                </div>
                <BulletList
                  items={sections.validationTrackerAnalysis.validatedAssumptions}
                  emptyText="None validated yet."
                />
              </div>
              <div className="clay-panel p-3.5 space-y-2">
                <div className="font-semibold text-rose-700 dark:text-rose-300">
                  Invalidated / Challenged
                </div>
                <BulletList
                  items={sections.validationTrackerAnalysis.invalidatedAssumptions}
                  emptyText="None challenged yet."
                />
              </div>
              <div className="clay-panel p-3.5 space-y-2">
                <div className="font-semibold text-[#7A5210] dark:text-[#E9B96D]">
                  Untested / In-Progress
                </div>
                <BulletList
                  items={sections.validationTrackerAnalysis.untestedAssumptions}
                  emptyText="No untested assumptions pending."
                />
              </div>
            </div>
          </div>
        </section>

        {/* F. Competitor Analysis */}
        <section className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-display text-base font-bold text-[#25243A] dark:text-[#F3F0FF]">
              F. Competitor Analysis
            </h2>
            <ProvenanceTag type="founder" label="Saved Competitor Research + AI Comparison" />
          </div>
          <div className="clay-inset p-5 space-y-4 text-xs">
            {reportData.competitors.length === 0 ? (
              <p className="clay-panel p-4 text-[#77758D] dark:text-[#B0ADC5]">
                No structured competitors saved yet. Current alternatives noted by founder:{' '}
                {activeIdea.currentAlternatives || 'None listed'}.
              </p>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {reportData.competitors.map((c) => (
                  <div key={c.id} className="clay-panel p-4 space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <strong className="font-display text-sm text-[#25243A] dark:text-[#F3F0FF]">
                        {c.name}
                      </strong>
                      <span className="text-[#5D4BC4] dark:text-[#A99AF5] font-semibold">
                        {c.pricingInfo || 'Pricing N/A'}
                      </span>
                    </div>
                    <p className="text-[#77758D] dark:text-[#B0ADC5]">{c.productDescription}</p>
                    <p className="text-[#25243A] dark:text-[#F3F0FF]">
                      <strong>Strengths:</strong> {c.strengths || '—'}
                    </p>
                    <p className="text-[#25243A] dark:text-[#F3F0FF]">
                      <strong>Weaknesses:</strong> {c.weaknesses || '—'}
                    </p>
                    <p className="text-[#1F6B4E] dark:text-[#70B99A]">
                      <strong>Differentiation:</strong> {c.differentiation || '—'}
                    </p>
                  </div>
                ))}
              </div>
            )}

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <div className="clay-panel p-3.5 space-y-1.5">
                <div className="font-semibold text-[#25243A] dark:text-[#F3F0FF]">
                  Comparison with Our Startup
                </div>
                <p className="text-[#25243A] dark:text-[#F3F0FF] leading-relaxed">
                  {sections.competitorAnalysis.comparisonSummary}
                </p>
              </div>
              <div className="clay-panel p-3.5 space-y-2">
                <div className="font-semibold text-[#1F6B4E] dark:text-[#70B99A]">
                  Differentiation Opportunities
                </div>
                <BulletList items={sections.competitorAnalysis.differentiationOpportunities} />
              </div>
            </div>
          </div>
        </section>

        {/* G. Market Opportunity */}
        <section className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-display text-base font-bold text-[#25243A] dark:text-[#F3F0FF]">
              G. Market Opportunity
            </h2>
            <ProvenanceTag type="ai" label="Founder Target + AI Opportunity Estimate" />
          </div>
          <div className="clay-inset p-5 space-y-3 text-xs">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <div className="clay-panel p-3.5 space-y-1">
                <div className="font-semibold text-[#77758D] dark:text-[#B0ADC5]">Target Segment</div>
                <p className="text-[#25243A] dark:text-[#F3F0FF] leading-relaxed">
                  {sections.marketOpportunity.targetSegment}
                </p>
              </div>
              <div className="clay-panel p-3.5 space-y-1">
                <div className="font-semibold text-[#7A5210] dark:text-[#E9B96D]">
                  Potential Market Opportunity (AI Estimate)
                </div>
                <p className="text-[#25243A] dark:text-[#F3F0FF] leading-relaxed">
                  {sections.marketOpportunity.potentialOpportunity}
                </p>
              </div>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <div className="clay-panel p-3.5 space-y-2">
                <div className="font-semibold text-[#25243A] dark:text-[#F3F0FF]">Customer Needs</div>
                <BulletList items={sections.marketOpportunity.customerNeeds} />
              </div>
              <div className="clay-panel p-3.5 space-y-2">
                <div className="font-semibold text-[#7A5210] dark:text-[#E9B96D]">
                  Market Assumptions &amp; Limitations
                </div>
                <BulletList items={sections.marketOpportunity.assumptionsAndLimitations} />
              </div>
            </div>
          </div>
        </section>

        {/* H. Risks and Challenges */}
        <section className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-display text-base font-bold text-[#25243A] dark:text-[#F3F0FF]">
              H. Risks and Challenges
            </h2>
            <ProvenanceTag type="ai" label="AI Risk Assessment + Untested Gaps" />
          </div>
          <div className="clay-inset p-5 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3 text-xs">
            <div className="clay-panel p-3.5 space-y-2">
              <div className="font-semibold text-rose-700 dark:text-rose-300">Product Risks</div>
              <BulletList items={sections.risksAndChallenges.productRisks} />
            </div>
            <div className="clay-panel p-3.5 space-y-2">
              <div className="font-semibold text-rose-700 dark:text-rose-300">Market Risks</div>
              <BulletList items={sections.risksAndChallenges.marketRisks} />
            </div>
            <div className="clay-panel p-3.5 space-y-2">
              <div className="font-semibold text-rose-700 dark:text-rose-300">
                Customer Adoption Risks
              </div>
              <BulletList items={sections.risksAndChallenges.customerAdoptionRisks} />
            </div>
            <div className="clay-panel p-3.5 space-y-2">
              <div className="font-semibold text-rose-700 dark:text-rose-300">Competitor Risks</div>
              <BulletList items={sections.risksAndChallenges.competitorRisks} />
            </div>
            <div className="clay-panel p-3.5 space-y-2 md:col-span-2 lg:col-span-2">
              <div className="font-semibold text-rose-700 dark:text-rose-300">
                Technical &amp; Operational Risks
              </div>
              <BulletList items={sections.risksAndChallenges.technicalOperationalRisks} />
            </div>
          </div>
        </section>

        {/* I. AI Recommendations */}
        <section className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-display text-base font-bold text-[#25243A] dark:text-[#F3F0FF]">
              I. AI Recommendations
            </h2>
            <ProvenanceTag type="insights" label="Actionable Mentor Guidance" />
          </div>
          <div className="clay-inset p-5 grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
            <div className="clay-panel p-3.5 space-y-2">
              <div className="font-semibold text-[#5D4BC4] dark:text-[#A99AF5]">
                What to Improve in the Product
              </div>
              <BulletList
                items={sections.aiRecommendations.whatToImprove}
                emptyText="Generate Final Report for tailored product improvement suggestions."
              />
            </div>
            <div className="clay-panel p-3.5 space-y-2">
              <div className="font-semibold text-[#5D4BC4] dark:text-[#A99AF5]">What to Test Next</div>
              <BulletList items={sections.aiRecommendations.whatToTestNext} />
            </div>
            <div className="clay-panel p-3.5 space-y-2">
              <div className="font-semibold text-[#7A5210] dark:text-[#E9B96D]">
                Unverified Assumptions Remaining
              </div>
              <BulletList items={sections.aiRecommendations.unverifiedAssumptions} />
            </div>
            <div className="clay-panel p-3.5 space-y-2">
              <div className="font-semibold text-[#1F6B4E] dark:text-[#70B99A]">
                How Customer Feedback Improves the Product
              </div>
              <BulletList
                items={sections.aiRecommendations.howFeedbackImprovesProduct}
                emptyText="Collect customer feedback in Interviews to inform product iterations."
              />
            </div>
            <div className="clay-panel p-3.5 space-y-2 md:col-span-2">
              <div className="font-semibold text-[#25243A] dark:text-[#F3F0FF]">
                Suggested Founder Priorities
              </div>
              <BulletList items={sections.aiRecommendations.founderPriorities} />
            </div>
          </div>
        </section>

        {/* J. Final Validation Verdict */}
        <section className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-display text-base font-bold text-[#25243A] dark:text-[#F3F0FF]">
              J. Final Validation Verdict
            </h2>
            <ProvenanceTag
              type="insights"
              label={`Confidence: ${sections.verdict.confidenceLevel}${sections.verdict.isPreliminary ? ' · Preliminary' : ''}`}
            />
          </div>
          <div className="clay-panel p-5 space-y-4 text-xs">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="space-y-1.5 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <Award className="h-4 w-4 text-[#7865D9] dark:text-[#A99AF5]" aria-hidden="true" />
                  <span className="font-display text-base font-bold text-[#25243A] dark:text-[#F3F0FF]">
                    Verdict: {sections.verdict.status}
                  </span>
                  <span className={`rounded-lg px-2.5 py-0.5 text-[11px] font-semibold ${vStyle.badge}`}>
                    Score: {sections.verdict.validationScore}/100
                  </span>
                  {sections.verdict.isPreliminary && (
                    <span className="rounded-lg bg-[#E9B96D]/25 px-2.5 py-0.5 text-[11px] font-semibold text-[#7A5210] dark:text-[#E9B96D]">
                      Preliminary Assessment
                    </span>
                  )}
                </div>
                <div
                  className="h-3 w-full max-w-md rounded-lg bg-[#DCD9EE] dark:bg-[#191928] overflow-hidden"
                  role="progressbar"
                  aria-valuenow={sections.verdict.validationScore}
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-label="Validation Score"
                >
                  <div
                    className={`h-full rounded-lg transition-all duration-300 ${vStyle.bar}`}
                    style={{ width: `${sections.verdict.validationScore}%` }}
                  />
                </div>
              </div>
              <div className="clay-inset px-4 py-2.5 text-center shrink-0">
                <div className="text-[11px] text-[#77758D] dark:text-[#B0ADC5] font-semibold">
                  Confidence Level
                </div>
                <div className="font-display text-sm font-bold text-[#25243A] dark:text-[#F3F0FF]">
                  {sections.verdict.confidenceLevel}
                </div>
              </div>
            </div>

            <p className="clay-inset p-4 text-sm text-[#25243A] dark:text-[#F3F0FF] leading-relaxed">
              {sections.verdict.verdictExplanation}
            </p>

            {/* Category-Wise Breakdown (A–E = 100 pts) */}
            {sections.verdict.scoreBreakdown && (
              <div className="space-y-4">
                <div className="clay-inset p-4 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="font-display text-sm font-bold text-[#25243A] dark:text-[#F3F0FF]">
                      Validation Score Breakdown by Category (Sum = {sections.verdict.scoreBreakdown.totalScore}/100)
                    </h3>
                    <button
                      type="button"
                      onClick={() => setShowScoreMethodology((p) => !p)}
                      aria-expanded={showScoreMethodology}
                      className="no-print inline-flex items-center gap-1.5 text-xs font-semibold text-[#5D4BC4] dark:text-[#A99AF5] hover:underline"
                    >
                      <HelpCircle className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>
                        {showScoreMethodology
                          ? 'Hide scoring formula'
                          : 'How is your Validation Score calculated?'}
                      </span>
                    </button>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                    {sections.verdict.scoreBreakdown.categories.map((cat) => {
                      const pct = Math.round((cat.score / cat.maxScore) * 100);
                      return (
                        <div key={cat.id} className="clay-panel p-3.5 space-y-2">
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-semibold text-[#25243A] dark:text-[#F3F0FF]">
                              {cat.code}. {cat.name}
                            </span>
                            <span className="font-mono text-xs font-bold tabular-nums text-[#5D4BC4] dark:text-[#A99AF5]">
                              {cat.score}/{cat.maxScore}
                            </span>
                          </div>
                          <div
                            className="h-2 w-full rounded-full bg-[#DCD9EE] dark:bg-[#191928] overflow-hidden"
                            role="progressbar"
                            aria-valuenow={cat.score}
                            aria-valuemin={0}
                            aria-valuemax={cat.maxScore}
                            aria-label={`${cat.name} score`}
                          >
                            <div
                              className="h-full rounded-full bg-gradient-to-r from-[#7865D9] to-[#70B99A] transition-all duration-300"
                              style={{ width: `${pct}%` }}
                            />
                          </div>
                          <p className="text-[11px] text-[#77758D] dark:text-[#B0ADC5] leading-relaxed">
                            {cat.description}
                          </p>
                          {cat.supportingEvidence.length > 0 && (
                            <p className="text-[11px] text-[#1F6B4E] dark:text-[#70B99A]">
                              <strong>+ Helped:</strong> {cat.supportingEvidence[0]}
                            </p>
                          )}
                          {cat.missingEvidence.length > 0 && (
                            <p className="text-[11px] text-[#7A5210] dark:text-[#E9B96D]">
                              <strong>Missing:</strong> {cat.missingEvidence[0]}
                            </p>
                          )}
                        </div>
                      );
                    })}
                  </div>

                  {showScoreMethodology && (
                    <div className="clay-panel p-4 space-y-3 border border-[#7865D9]/20">
                      <h4 className="font-display text-xs font-bold text-[#25243A] dark:text-[#F3F0FF]">
                        How Is Your Validation Score Calculated?
                      </h4>
                      <p className="text-xs text-[#77758D] dark:text-[#B0ADC5] leading-relaxed">
                        Your score updates automatically whenever workspace evidence changes—no extra AI calls needed. It measures five evidence-backed dimensions totaling 100 points:
                      </p>
                      <ul className="space-y-1 text-xs list-disc pl-4 text-[#25243A] dark:text-[#F3F0FF]">
                        {sections.verdict.scoreBreakdown.methodologyRules.map((rule, idx) => (
                          <li key={idx} className="leading-relaxed">
                            {rule}
                          </li>
                        ))}
                      </ul>
                      <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 text-[11px] pt-1">
                        <div className="clay-inset px-2.5 py-1.5">
                          <strong className="block text-rose-700 dark:text-rose-300">0–30</strong>
                          <span className="text-[#77758D] dark:text-[#B0ADC5]">Very Early Validation</span>
                        </div>
                        <div className="clay-inset px-2.5 py-1.5">
                          <strong className="block text-[#7A5210] dark:text-[#E9B96D]">31–50</strong>
                          <span className="text-[#77758D] dark:text-[#B0ADC5]">Needs More Validation</span>
                        </div>
                        <div className="clay-inset px-2.5 py-1.5">
                          <strong className="block text-[#275A8C] dark:text-[#8CB8EF]">51–70</strong>
                          <span className="text-[#77758D] dark:text-[#B0ADC5]">Some Promising Evidence</span>
                        </div>
                        <div className="clay-inset px-2.5 py-1.5">
                          <strong className="block text-[#1F6B4E] dark:text-[#70B99A]">71–85</strong>
                          <span className="text-[#77758D] dark:text-[#B0ADC5]">Strong Validation Evidence</span>
                        </div>
                        <div className="clay-inset px-2.5 py-1.5">
                          <strong className="block text-[#1F6B4E] dark:text-[#70B99A]">86–100</strong>
                          <span className="text-[#77758D] dark:text-[#B0ADC5]">Very Strong Validation Evidence</span>
                        </div>
                      </div>
                    </div>
                  )}
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  <div className="clay-inset p-3.5 space-y-2">
                    <div className="font-semibold text-[#5D4BC4] dark:text-[#A99AF5]">
                      Why Your Score Is Here (Positive &amp; Limiting Factors)
                    </div>
                    <BulletList items={sections.verdict.scoreBreakdown.positiveFactors} />
                    {sections.verdict.scoreBreakdown.limitingFactors.length > 0 && (
                      <div className="pt-2 border-t border-[#7865D9]/15 space-y-1">
                        <div className="text-[11px] font-semibold text-[#7A5210] dark:text-[#E9B96D]">
                          Score Limitations / Non-Counting Records:
                        </div>
                        <BulletList items={sections.verdict.scoreBreakdown.limitingFactors} />
                      </div>
                    )}
                  </div>
                  <div className="clay-inset p-3.5 space-y-2">
                    <div className="font-semibold text-[#7A5210] dark:text-[#E9B96D]">
                      Evidence Missing to Raise Your Score
                    </div>
                    <BulletList
                      items={sections.verdict.scoreBreakdown.missingEvidence}
                      emptyText="Core evidence categories are well covered."
                    />
                  </div>
                </div>
              </div>
            )}

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <div className="clay-inset p-3.5 space-y-2">
                <div className="flex items-center gap-1.5 font-semibold text-[#1F6B4E] dark:text-[#70B99A]">
                  <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Key Supporting Evidence</span>
                </div>
                <BulletList items={sections.verdict.supportingEvidence} />
              </div>
              <div className="clay-inset p-3.5 space-y-2">
                <div className="flex items-center gap-1.5 font-semibold text-rose-700 dark:text-rose-300">
                  <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Major Weaknesses</span>
                </div>
                <BulletList items={sections.verdict.majorWeaknesses} />
              </div>
            </div>
          </div>
        </section>

        {/* K. Next Steps */}
        <section className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-display text-base font-bold text-[#25243A] dark:text-[#F3F0FF]">
              K. Next Steps
            </h2>
            <ProvenanceTag type="founder" label="Prioritized Action Roadmap" />
          </div>
          <div className="clay-inset p-5 grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
            <div className="clay-panel p-3.5 space-y-2">
              <div className="font-semibold text-[#5D4BC4] dark:text-[#A99AF5]">
                Immediate Actions (This Week)
              </div>
              <BulletList items={sections.nextSteps.immediate} />
            </div>
            <div className="clay-panel p-3.5 space-y-2">
              <div className="font-semibold text-[#1F6B4E] dark:text-[#70B99A]">
                Short-Term Validation (2–4 Weeks)
              </div>
              <BulletList items={sections.nextSteps.shortTerm} />
            </div>
            <div className="clay-panel p-3.5 space-y-2">
              <div className="font-semibold text-[#77758D] dark:text-[#B0ADC5]">
                Long-Term Development
              </div>
              <BulletList items={sections.nextSteps.longTerm} />
            </div>
          </div>
        </section>
      </article>
    </motion.div>
  );
}

