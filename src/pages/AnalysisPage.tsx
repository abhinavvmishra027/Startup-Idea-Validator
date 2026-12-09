import {
  AlertCircle,
  Check,
  ChevronDown,
  ChevronUp,
  Copy,
  Download,
  FlaskConical,
  HelpCircle,
  ListChecks,
  RefreshCw,
  Save,
  ShieldAlert,
  Sparkles,
  Target,
  Users,
  Workflow,
} from 'lucide-react';
import { motion } from 'motion/react';
import { useEffect, useMemo, useState } from 'react';
import { ActiveIdeaBanner } from '../components/common/ActiveIdeaBanner';
import { EmptyState } from '../components/common/EmptyState';
import { useValidator } from '../context/ValidatorContext';
import {
  DEMO_LOADING_QUIPS,
  fetchAiHealth,
  identifyTargetCustomersWithAI,
  runDemoAnalysis,
  runLiveGeminiAnalysis,
} from '../services/analysisService';
import { buildAnalysisMarkdown, downloadTextFile } from '../services/reportService';
import type { IdeaAnalysis, TargetCustomerProfile } from '../types/validator';

type SectionKey =
  | 'problemClarity'
  | 'targetCustomerAnalysis'
  | 'customerPainPoints'
  | 'existingAlternativesAnalysis'
  | 'proposedSolutionAssessment'
  | 'keyAssumptions'
  | 'potentialRisks'
  | 'missingInformation'
  | 'suggestedExperiments';

const ALL_SECTIONS: SectionKey[] = [
  'problemClarity',
  'targetCustomerAnalysis',
  'customerPainPoints',
  'existingAlternativesAnalysis',
  'proposedSolutionAssessment',
  'keyAssumptions',
  'potentialRisks',
  'missingInformation',
  'suggestedExperiments',
];

export function AnalysisPage() {
  const {
    db,
    activeIdea,
    saveAnalysis,
    addValidationItem,
    getCanvasForIdea,
    updateCanvas,
    getAuthHeaders,
    notify,
  } = useValidator();

  const [engine, setEngine] = useState<'demo' | 'gemini'>('demo');
  const [isRunning, setIsRunning] = useState(false);
  const [progress, setProgress] = useState(0);
  const [stageLabel, setStageLabel] = useState('');
  const [quipIndex, setQuipIndex] = useState(0);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [draftAnalysis, setDraftAnalysis] = useState<IdeaAnalysis | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [targetProfile, setTargetProfile] = useState<TargetCustomerProfile | null>(null);
  const [isIdentifyingCustomers, setIsIdentifyingCustomers] = useState(false);
  const [expanded, setExpanded] = useState<Record<SectionKey, boolean>>(() =>
    ALL_SECTIONS.reduce((acc, k) => ({ ...acc, [k]: true }), {} as Record<SectionKey, boolean>)
  );

  const ideaAnalyses = useMemo(
    () =>
      activeIdea
        ? db.analyses.filter((a) => a.ideaId === activeIdea.id)
        : [],
    [db.analyses, activeIdea]
  );

  useEffect(() => {
    let mounted = true;
    fetchAiHealth().then((status) => {
      if (mounted && status.aiConfigured) {
        setEngine('gemini');
      }
    });
    return () => {
      mounted = false;
    };
  }, []);

  useEffect(() => {
    setDraftAnalysis(null);
    setSelectedId(ideaAnalyses[0]?.id ?? null);
    setErrorMsg(null);
    setTargetProfile(null);
  }, [activeIdea?.id]);

  useEffect(() => {
    if (!isRunning) return;
    setQuipIndex(Math.floor(Math.random() * DEMO_LOADING_QUIPS.length));
    const timer = window.setInterval(() => {
      setQuipIndex((prev) => (prev + 1) % DEMO_LOADING_QUIPS.length);
    }, 900);
    return () => window.clearInterval(timer);
  }, [isRunning]);

  const currentAnalysis: IdeaAnalysis | null = useMemo(() => {
    if (draftAnalysis && draftAnalysis.ideaId === activeIdea?.id) {
      return draftAnalysis;
    }
    if (selectedId) {
      const found = ideaAnalyses.find((a) => a.id === selectedId);
      if (found) return found;
    }
    return ideaAnalyses[0] ?? null;
  }, [draftAnalysis, activeIdea?.id, selectedId, ideaAnalyses]);

  const isUnsavedDraft = Boolean(
    draftAnalysis &&
      draftAnalysis.ideaId === activeIdea?.id &&
      !ideaAnalyses.some((a) => a.id === draftAnalysis.id)
  );

  const handleRunAnalysis = async () => {
    if (!activeIdea) return;
    setErrorMsg(null);
    setIsRunning(true);
    setProgress(8);
    setStageLabel('Preparing idea details...');

    try {
      const headers = engine === 'gemini' ? await getAuthHeaders() : {};
      const result =
        engine === 'gemini'
          ? await runLiveGeminiAnalysis(
              activeIdea,
              (pct, label) => {
                setProgress(pct);
                setStageLabel(label);
              },
              headers
            )
          : await runDemoAnalysis(activeIdea, (pct, label) => {
              setProgress(pct);
              setStageLabel(label);
            });

      setDraftAnalysis(result);
      saveAnalysis(result);
      setSelectedId(result.id);
      notify(
        engine === 'gemini'
          ? 'Live Gemini AI analysis generated and saved.'
          : 'Demo Analysis Engine hypotheses generated and saved.'
      );
    } catch (err) {
      const message =
        err instanceof Error
          ? err.message
          : 'Unable to run analysis right now. Try switching to Demo Analysis Engine.';
      setErrorMsg(message);
      notify(message, 'error');
    } finally {
      setIsRunning(false);
    }
  };

  const handleIdentifyCustomers = async () => {
    if (!activeIdea) return;
    setErrorMsg(null);
    setIsIdentifyingCustomers(true);
    try {
      const headers = await getAuthHeaders();
      const profile = await identifyTargetCustomersWithAI(activeIdea, headers);
      setTargetProfile(profile);
      notify('Beachhead target customer profile generated.');
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'Unable to identify target customers right now.';
      setErrorMsg(message);
      notify(message, 'error');
    } finally {
      setIsIdentifyingCustomers(false);
    }
  };

  const handleApplyBeachheadToCanvas = () => {
    if (!activeIdea || !targetProfile?.primaryBeachhead) return;
    const canvas = getCanvasForIdea(activeIdea);
    updateCanvas(
      activeIdea.id,
      { ...canvas, customerSegment: targetProfile.primaryBeachhead },
      true
    );
    notify('Applied primary beachhead segment to Problem Canvas.');
  };

  const handleSaveAnalysis = () => {
    if (!currentAnalysis) return;
    saveAnalysis(currentAnalysis);
    setDraftAnalysis(null);
    setSelectedId(currentAnalysis.id);
    notify('Analysis snapshot saved to workspace.');
  };

  const handleCopy = async () => {
    if (!activeIdea || !currentAnalysis) return;
    const text = buildAnalysisMarkdown(activeIdea, currentAnalysis);
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      notify('Analysis copied to clipboard.');
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      notify('Clipboard access failed. Use Export Markdown instead.', 'error');
    }
  };

  const handleExport = () => {
    if (!activeIdea || !currentAnalysis) return;
    const md = buildAnalysisMarkdown(activeIdea, currentAnalysis);
    const slug = activeIdea.name.toLowerCase().replace(/[^a-z0-9]+/g, '-');
    downloadTextFile(`${slug}-analysis.md`, md, 'text/markdown');
    notify('Analysis Markdown exported.');
  };

  const handlePushAssumptions = () => {
    if (!activeIdea || !currentAnalysis) return;
    const existing = new Set(
      db.validations
        .filter((v) => v.ideaId === activeIdea.id)
        .map((v) => v.assumption.trim().toLowerCase())
    );
    let added = 0;
    for (const assumption of currentAnalysis.keyAssumptions) {
      if (!existing.has(assumption.trim().toLowerCase())) {
        addValidationItem({
          ideaId: activeIdea.id,
          assumption,
          hypothesis: `If "${assumption.slice(0, 90)}" holds true in customer interviews, pilot interest will increase.`,
          evidenceRequired: 'Direct behavioural examples from at least 5 target customer interviews.',
          experimentDesign:
            currentAnalysis.suggestedExperiments[0]?.method || 'Customer Discovery Interviews',
          observations: '',
          results: '',
          confidenceLevel: 'Low',
          nextActions: 'Schedule discovery interviews and record evidence in Validation Tracker.',
          status: 'Not tested',
        });
        added += 1;
      }
    }
    if (added > 0) {
      notify(`Added ${added} assumption${added > 1 ? 's' : ''} to Validation Tracker as "Not tested".`);
    } else {
      notify('All assumptions from this analysis are already in your Validation Tracker.', 'info');
    }
  };

  const toggleSection = (key: SectionKey) => {
    setExpanded((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const allExpanded = ALL_SECTIONS.every((k) => expanded[k]);
  const toggleAll = () => {
    const target = !allExpanded;
    setExpanded(
      ALL_SECTIONS.reduce((acc, k) => ({ ...acc, [k]: target }), {} as Record<SectionKey, boolean>)
    );
  };

  const cards = currentAnalysis
    ? [
        {
          key: 'problemClarity' as SectionKey,
          title: '1. Problem Clarity',
          icon: Target,
          tint: 'bg-[#A69AEF]/25 text-[#5D4BC4]',
          type: 'text' as const,
          text: currentAnalysis.problemClarity,
        },
        {
          key: 'targetCustomerAnalysis' as SectionKey,
          title: '2. Target Customer Analysis',
          icon: Users,
          tint: 'bg-[#B9D9F5]/55 text-[#2C5B88]',
          type: 'text' as const,
          text: currentAnalysis.targetCustomerAnalysis,
        },
        {
          key: 'customerPainPoints' as SectionKey,
          title: '3. Customer Pain Points',
          icon: AlertCircle,
          tint: 'bg-[#E9B96D]/25 text-[#7A5210]',
          type: 'list' as const,
          items: currentAnalysis.customerPainPoints,
        },
        {
          key: 'existingAlternativesAnalysis' as SectionKey,
          title: '4. Existing Alternatives',
          icon: Workflow,
          tint: 'bg-[#EBEAF5] text-[#25243A]',
          type: 'text' as const,
          text: currentAnalysis.existingAlternativesAnalysis,
        },
        {
          key: 'proposedSolutionAssessment' as SectionKey,
          title: '5. Proposed Solution Assessment',
          icon: Sparkles,
          tint: 'bg-[#70B99A]/20 text-[#1F6B4E]',
          type: 'text' as const,
          text: currentAnalysis.proposedSolutionAssessment,
        },
        {
          key: 'keyAssumptions' as SectionKey,
          title: '6. Key Assumptions',
          icon: ListChecks,
          tint: 'bg-[#A69AEF]/25 text-[#5D4BC4]',
          type: 'list' as const,
          items: currentAnalysis.keyAssumptions,
        },
        {
          key: 'potentialRisks' as SectionKey,
          title: '7. Potential Risks',
          icon: ShieldAlert,
          tint: 'bg-rose-100 text-rose-700',
          type: 'list' as const,
          items: currentAnalysis.potentialRisks,
        },
        {
          key: 'missingInformation' as SectionKey,
          title: '8. Missing Information',
          icon: HelpCircle,
          tint: 'bg-[#E9B96D]/25 text-[#7A5210]',
          type: 'list' as const,
          items: currentAnalysis.missingInformation,
        },
        {
          key: 'suggestedExperiments' as SectionKey,
          title: '9. Suggested Validation Experiments',
          icon: FlaskConical,
          tint: 'bg-[#70B99A]/20 text-[#1F6B4E]',
          type: 'experiments' as const,
          experiments: currentAnalysis.suggestedExperiments,
        },
      ]
    : [];

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.2 }}
      className="space-y-6"
    >
      <ActiveIdeaBanner subtitle="Select an idea to generate structured validation hypotheses." />

      {activeIdea && (
        <>
          {/* Engine + Controls */}
          <section className="clay-card p-6 space-y-5">
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="font-display text-lg font-bold text-[#25243A]">
                    Structured Idea Analysis
                  </h2>
                  <span className="rounded-lg bg-[#E9B96D]/25 px-2.5 py-0.5 text-xs font-semibold text-[#7A5210]">
                    {engine === 'demo' ? 'DEMO Analysis Engine' : 'Live Gemini AI'}
                  </span>
                </div>
                <p className="text-xs text-[#77758D]">
                  Hypotheses Only — Not Market Proof. Generated sections highlight assumptions and blind spots for you to test with real users.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2.5">
                <div className="clay-inset p-1 flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => setEngine('demo')}
                    className={`rounded-xl px-3 py-1.5 text-xs font-semibold transition-all whitespace-nowrap ${
                      engine === 'demo'
                        ? 'bg-white dark:bg-[#252539] text-[#25243A] shadow-sm'
                        : 'text-[#77758D] hover:text-[#25243A]'
                    }`}
                  >
                    Demo Engine
                  </button>
                  <button
                    type="button"
                    onClick={() => setEngine('gemini')}
                    className={`rounded-xl px-3 py-1.5 text-xs font-semibold transition-all whitespace-nowrap ${
                      engine === 'gemini'
                        ? 'bg-white dark:bg-[#252539] text-[#7865D9] shadow-sm'
                        : 'text-[#77758D] hover:text-[#25243A]'
                    }`}
                  >
                    Live Gemini AI
                  </button>
                </div>

                <button
                  type="button"
                  disabled={isIdentifyingCustomers}
                  onClick={handleIdentifyCustomers}
                  className="clay-btn-secondary inline-flex items-center gap-2 px-3.5 py-2.5 text-xs font-semibold whitespace-nowrap disabled:opacity-60"
                >
                  <Users
                    className={`h-4 w-4 text-[#7865D9] ${isIdentifyingCustomers ? 'animate-pulse' : ''}`}
                    aria-hidden="true"
                  />
                  <span>
                    {isIdentifyingCustomers ? 'Profiling...' : 'Identify Customers (AI)'}
                  </span>
                </button>

                <button
                  type="button"
                  disabled={isRunning}
                  onClick={handleRunAnalysis}
                  className="clay-btn-primary inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold whitespace-nowrap disabled:opacity-60"
                >
                  <RefreshCw
                    className={`h-4 w-4 ${isRunning ? 'animate-spin' : ''}`}
                    aria-hidden="true"
                  />
                  <span>
                    {isRunning
                      ? 'Analyzing...'
                      : currentAnalysis
                        ? 'Regenerate Analysis'
                        : 'Run Analysis'}
                  </span>
                </button>
              </div>
            </div>

            {isRunning && (
              <div className="clay-inset p-4 space-y-2.5">
                <div className="flex items-center justify-between gap-3 text-xs font-semibold">
                  <span className="text-[#25243A]">
                    {stageLabel || DEMO_LOADING_QUIPS[quipIndex]}
                  </span>
                  <span className="font-mono text-[#7865D9] tabular-nums shrink-0">{progress}%</span>
                </div>
                <div className="h-2.5 w-full rounded-full bg-white/80 overflow-hidden">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-[#7865D9] to-[#A69AEF] transition-all duration-300"
                    style={{ width: `${progress}%` }}
                  />
                </div>
                <p className="text-[11px] text-[#77758D] italic">
                  {DEMO_LOADING_QUIPS[quipIndex]}
                </p>
              </div>
            )}

            {errorMsg && (
              <div className="rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-800 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <span>{errorMsg}</span>
                <button
                  type="button"
                  onClick={() => {
                    setEngine('demo');
                    setErrorMsg(null);
                  }}
                  className="font-semibold underline whitespace-nowrap self-start sm:self-auto"
                >
                  Switch to Demo Engine
                </button>
              </div>
            )}

            {/* Saved History + Action Bar */}
            {currentAnalysis && !isRunning && (
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 pt-2 border-t border-[#7865D9]/10">
                <div className="flex flex-wrap items-center gap-2">
                  {ideaAnalyses.length > 0 && (
                    <select
                      aria-label="Saved analysis version"
                      value={currentAnalysis.id}
                      onChange={(e) => {
                        setDraftAnalysis(null);
                        setSelectedId(e.target.value);
                      }}
                      className="clay-input px-3 py-1.5 text-xs font-medium"
                    >
                      {ideaAnalyses.map((item, idx) => (
                        <option key={item.id} value={item.id}>
                          {idx === 0 ? 'Latest · ' : ''}
                          {item.engine === 'gemini' ? 'Live Gemini AI' : 'Demo Engine'} (
                          {new Date(item.generatedAt).toLocaleString([], {
                            month: 'short',
                            day: 'numeric',
                            hour: '2-digit',
                            minute: '2-digit',
                          })}
                          )
                        </option>
                      ))}
                    </select>
                  )}
                  <button
                    type="button"
                    onClick={toggleAll}
                    className="clay-btn-secondary px-3 py-1.5 text-xs font-semibold whitespace-nowrap"
                  >
                    {allExpanded ? 'Collapse All' : 'Expand All'}
                  </button>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {isUnsavedDraft && (
                    <button
                      type="button"
                      onClick={handleSaveAnalysis}
                      className="clay-btn-secondary inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-[#1F6B4E]"
                    >
                      <Save className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Save Results</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={handlePushAssumptions}
                    className="clay-btn-secondary inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold whitespace-nowrap"
                  >
                    <ListChecks className="h-3.5 w-3.5 text-[#7865D9]" aria-hidden="true" />
                    <span>Send Assumptions to Tracker</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleCopy}
                    className="clay-btn-secondary inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold whitespace-nowrap"
                  >
                    {copied ? (
                      <Check className="h-3.5 w-3.5 text-[#1F6B4E]" aria-hidden="true" />
                    ) : (
                      <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                    )}
                    <span>{copied ? 'Copied' : 'Copy'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleExport}
                    className="clay-btn-secondary inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold whitespace-nowrap"
                  >
                    <Download className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Export MD</span>
                  </button>
                </div>
              </div>
            )}
          </section>

          {/* AI Target Customer Beachhead Profile */}
          {targetProfile && (
            <section className="clay-card p-6 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#B9D9F5]/55 text-[#2C5B88]">
                    <Users className="h-4 w-4" aria-hidden="true" />
                  </span>
                  <div>
                    <h3 className="font-display text-sm font-bold text-[#25243A]">
                      Target Customer &amp; Beachhead Profile (AI Hypothesis)
                    </h3>
                    <p className="text-[11px] text-[#77758D]">
                      Use this outreach profile to recruit your first 10 discovery interviews.
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={handleApplyBeachheadToCanvas}
                    className="clay-btn-secondary px-3 py-1.5 text-xs font-semibold whitespace-nowrap"
                  >
                    Apply Beachhead to Canvas
                  </button>
                  <button
                    type="button"
                    onClick={() => setTargetProfile(null)}
                    className="text-xs font-semibold text-[#77758D] hover:text-[#25243A] px-2 py-1"
                  >
                    Dismiss
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
                <div className="clay-inset p-4 space-y-1.5">
                  <span className="font-semibold text-[#7865D9]">Primary Beachhead Cohort</span>
                  <p className="text-sm text-[#25243A] leading-relaxed">
                    {targetProfile.primaryBeachhead}
                  </p>
                </div>
                <div className="clay-inset p-4 space-y-1.5">
                  <span className="font-semibold text-[#2C5B88]">Buyer vs. End-User</span>
                  <p className="text-sm text-[#25243A] leading-relaxed">
                    {targetProfile.buyerVsUser}
                  </p>
                </div>
                <div className="clay-inset p-4 space-y-1.5">
                  <span className="font-semibold text-[#7A5210]">Urgent Trigger Events</span>
                  <ul className="space-y-1 text-[#25243A] list-disc pl-4">
                    {targetProfile.triggerEvents.map((ev, i) => (
                      <li key={i}>{ev}</li>
                    ))}
                  </ul>
                </div>
                <div className="clay-inset p-4 space-y-1.5">
                  <span className="font-semibold text-[#1F6B4E]">Where to Recruit Interviewees</span>
                  <ul className="space-y-1 text-[#25243A] list-disc pl-4">
                    {targetProfile.whereToFindThem.map((place, i) => (
                      <li key={i}>{place}</li>
                    ))}
                  </ul>
                </div>
                {targetProfile.secondarySegments.length > 0 && (
                  <div className="clay-inset p-4 space-y-1.5">
                    <span className="font-semibold text-[#77758D]">Deferred Secondary Segments</span>
                    <ul className="space-y-1 text-[#25243A] list-disc pl-4">
                      {targetProfile.secondarySegments.map((seg, i) => (
                        <li key={i}>{seg}</li>
                      ))}
                    </ul>
                  </div>
                )}
                {targetProfile.disqualifyingTraits.length > 0 && (
                  <div className="clay-inset p-4 space-y-1.5">
                    <span className="font-semibold text-rose-700">Disqualifying Traits</span>
                    <ul className="space-y-1 text-[#25243A] list-disc pl-4">
                      {targetProfile.disqualifyingTraits.map((trait, i) => (
                        <li key={i}>{trait}</li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            </section>
          )}

          {/* Loading Skeleton */}
          {isRunning ? (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              {[1, 2, 3, 4].map((n) => (
                <div key={n} className="clay-card p-6 space-y-3">
                  <div className="clay-shimmer h-5 w-44 rounded-lg" />
                  <div className="clay-shimmer h-4 w-full rounded-lg" />
                  <div className="clay-shimmer h-4 w-5/6 rounded-lg" />
                  <div className="clay-shimmer h-4 w-2/3 rounded-lg" />
                </div>
              ))}
            </div>
          ) : !currentAnalysis ? (
            <EmptyState
              icon={Sparkles}
              title={`No analysis generated yet for "${activeIdea.name}"`}
              description="Run the Demo Analysis Engine for instant offline-ready hypotheses or select Live Gemini AI to synthesize structured validation prompts."
              actionLabel="Run First Analysis"
              onAction={handleRunAnalysis}
            />
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              {cards.map((card) => {
                const Icon = card.icon;
                const isOpen = expanded[card.key];
                const isWide = card.key === 'suggestedExperiments';
                return (
                  <article
                    key={card.key}
                    className={`clay-card p-5 space-y-3 ${isWide ? 'md:col-span-2' : ''}`}
                  >
                    <button
                      type="button"
                      onClick={() => toggleSection(card.key)}
                      aria-expanded={isOpen}
                      className="w-full flex items-center justify-between gap-3 text-left"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <span
                          className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${card.tint}`}
                        >
                          <Icon className="h-4 w-4" aria-hidden="true" />
                        </span>
                        <div>
                          <h3 className="font-display text-sm font-bold text-[#25243A]">
                            {card.title}
                          </h3>
                          <span className="text-[11px] font-medium text-[#77758D]">
                            Hypothesis to verify
                          </span>
                        </div>
                      </div>
                      {isOpen ? (
                        <ChevronUp className="h-4 w-4 text-[#77758D] shrink-0" />
                      ) : (
                        <ChevronDown className="h-4 w-4 text-[#77758D] shrink-0" />
                      )}
                    </button>

                    {isOpen && (
                      <div className="pt-1 text-sm text-[#25243A] leading-relaxed">
                        {card.type === 'text' && (
                          <p className="clay-inset p-4 text-sm leading-relaxed">{card.text}</p>
                        )}
                        {card.type === 'list' && (
                          <ul className="space-y-2">
                            {card.items.map((item, idx) => (
                              <li
                                key={idx}
                                className="clay-inset px-4 py-2.5 text-sm leading-relaxed flex items-start gap-2.5"
                              >
                                <span className="font-mono text-xs font-bold text-[#7865D9] mt-0.5">
                                  {idx + 1}.
                                </span>
                                <span>{item}</span>
                              </li>
                            ))}
                          </ul>
                        )}
                        {card.type === 'experiments' && (
                          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                            {card.experiments.map((exp, idx) => (
                              <div key={idx} className="clay-inset p-4 space-y-2">
                                <div className="flex items-center justify-between gap-2">
                                  <span className="text-xs font-semibold text-[#1F6B4E] bg-[#70B99A]/20 px-2.5 py-0.5 rounded-lg">
                                    {exp.method}
                                  </span>
                                </div>
                                <h4 className="font-display text-sm font-bold text-[#25243A]">
                                  {exp.title}
                                </h4>
                                <p className="text-xs text-[#77758D] leading-relaxed">{exp.goal}</p>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    )}
                  </article>
                );
              })}
            </div>
          )}
        </>
      )}
    </motion.div>
  );
}
