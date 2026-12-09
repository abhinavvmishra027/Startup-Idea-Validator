import {
  BrainCircuit,
  CheckSquare,
  Edit3,
  History,
  Plus,
  Search,
  ShieldCheck,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { motion } from 'motion/react';
import { useMemo, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { ActiveIdeaBanner } from '../components/common/ActiveIdeaBanner';
import { ConfirmModal } from '../components/common/ConfirmModal';
import { EmptyState } from '../components/common/EmptyState';
import { AssumptionConfirmationModal } from '../components/insights/AssumptionConfirmationModal';
import { useTheme } from '../context/ThemeContext';
import { useValidator } from '../context/ValidatorContext';
import { generateAssumptionsWithAI } from '../services/analysisService';
import { calculateValidationScore } from '../services/validationScoring';
import {
  VALIDATION_STATUSES,
  type AssumptionEvaluation,
  type ConfidenceLevel,
  type InterviewEvidenceItem,
  type ValidationItem,
  type ValidationStatus,
} from '../types/validator';

interface ValidationFormState {
  assumption: string;
  hypothesis: string;
  evidenceRequired: string;
  experimentDesign: string;
  observations: string;
  results: string;
  confidenceLevel: ConfidenceLevel;
  nextActions: string;
  status: ValidationStatus;
}

const EMPTY_FORM: ValidationFormState = {
  assumption: '',
  hypothesis: '',
  evidenceRequired: '',
  experimentDesign: '',
  observations: '',
  results: '',
  confidenceLevel: 'Low',
  nextActions: '',
  status: 'Not tested',
};

const STATUS_STYLE: Record<ValidationStatus, { badge: string; bar: string }> = {
  'Not tested': {
    badge: 'bg-[#EBEAF5] text-[#5D5B74]',
    bar: '#A69AEF',
  },
  Testing: {
    badge: 'bg-[#E9B96D]/25 text-[#7A5210]',
    bar: '#E9B96D',
  },
  'Supported by evidence': {
    badge: 'bg-[#70B99A]/20 text-[#1F6B4E]',
    bar: '#70B99A',
  },
  'Challenged by evidence': {
    badge: 'bg-rose-100 text-rose-800',
    bar: '#E16B7C',
  },
};

export function ValidationPage() {
  const {
    db,
    auth,
    activeIdea,
    addValidationItem,
    updateValidationItem,
    confirmValidationStatusChange,
    deleteValidationItem,
    getAuthHeaders,
    notify,
  } = useValidator();
  const { isDark } = useTheme();

  const [form, setForm] = useState<ValidationFormState>(EMPTY_FORM);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [statusFilter, setStatusFilter] = useState<'All' | ValidationStatus>('All');
  const [search, setSearch] = useState('');
  const [deleteTarget, setDeleteTarget] = useState<ValidationItem | null>(null);
  const [confirmStatusModal, setConfirmStatusModal] = useState<{
    item: ValidationItem;
    targetStatus: ValidationStatus;
    evaluation: AssumptionEvaluation | null;
  } | null>(null);
  const [isGeneratingExperiments, setIsGeneratingExperiments] = useState(false);

  const latestInsightsReport = useMemo(() => {
    if (!activeIdea) return null;
    return (
      (db.interviewInsights ?? []).find(
        (r) => r.ideaId === activeIdea.id || r.ideaId === 'all'
      ) ?? null
    );
  }, [db.interviewInsights, activeIdea]);

  const evidenceById = useMemo(() => {
    const map = new Map<string, InterviewEvidenceItem>();
    for (const ev of latestInsightsReport?.evidenceItems ?? []) {
      map.set(ev.evidenceId, ev);
    }
    return map;
  }, [latestInsightsReport]);

  const evaluationByAssumptionId = useMemo(() => {
    const map = new Map<string, AssumptionEvaluation>();
    for (const ev of latestInsightsReport?.assumptionEvaluations ?? []) {
      map.set(ev.assumptionId, ev);
    }
    return map;
  }, [latestInsightsReport]);

  const auditsByValidationId = useMemo(() => {
    const map = new Map<string, NonNullable<typeof db.validationAudits>>();
    for (const entry of db.validationAudits ?? []) {
      const list = map.get(entry.validationId) ?? [];
      list.push(entry);
      map.set(entry.validationId, list);
    }
    return map;
  }, [db.validationAudits]);

  const confirmerLabel =
    auth.user?.name && auth.user?.email
      ? `${auth.user.name} (${auth.user.email})`
      : auth.user?.name || auth.user?.email || 'Founder';

  const items = useMemo(
    () =>
      activeIdea
        ? db.validations.filter((v) => v.ideaId === activeIdea.id)
        : [],
    [db.validations, activeIdea]
  );

  const filteredItems = useMemo(() => {
    const q = search.trim().toLowerCase();
    return items.filter((item) => {
      const matchesStatus =
        statusFilter === 'All' || item.status === statusFilter;
      const matchesQuery =
        !q ||
        item.assumption.toLowerCase().includes(q) ||
        item.hypothesis.toLowerCase().includes(q) ||
        item.results.toLowerCase().includes(q);
      return matchesStatus && matchesQuery;
    });
  }, [items, statusFilter, search]);

  const statusCounts = useMemo(
    () =>
      VALIDATION_STATUSES.map((status) => ({
        status,
        count: items.filter((i) => i.status === status).length,
        color: STATUS_STYLE[status].bar,
      })),
    [items]
  );

  const testedCount = items.filter(
    (i) =>
      i.status === 'Supported by evidence' || i.status === 'Challenged by evidence'
  ).length;
  const evidenceProgressPct =
    items.length > 0 ? Math.round((testedCount / items.length) * 100) : 0;

  const liveScore = useMemo(() => {
    if (!activeIdea) return null;
    return calculateValidationScore({
      idea: activeIdea,
      canvas: db.canvases[activeIdea.id] ?? null,
      competitors: db.competitors.filter((c) => c.ideaId === activeIdea.id),
      questions: db.questions.filter((q) => q.ideaId === activeIdea.id),
      interviews: db.interviews.filter((i) => i.ideaId === activeIdea.id),
      validations: items,
      interviewInsights: latestInsightsReport,
    });
  }, [activeIdea, db, items, latestInsightsReport]);

  const handleEdit = (item: ValidationItem) => {
    setForm({
      assumption: item.assumption,
      hypothesis: item.hypothesis,
      evidenceRequired: item.evidenceRequired,
      experimentDesign: item.experimentDesign,
      observations: item.observations,
      results: item.results,
      confidenceLevel: item.confidenceLevel,
      nextActions: item.nextActions,
      status: item.status,
    });
    setEditingId(item.id);
    setShowForm(true);
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!activeIdea) return;
    if (!form.assumption.trim() || !form.hypothesis.trim()) {
      notify('Please fill in both the assumption and testable hypothesis.', 'error');
      return;
    }

    if (editingId) {
      const original = items.find((i) => i.id === editingId);
      const statusChanged = original && original.status !== form.status;
      updateValidationItem(editingId, {
        ...form,
        assumption: form.assumption.trim(),
        hypothesis: form.hypothesis.trim(),
      });
      if (statusChanged && original) {
        const aiEval = evaluationByAssumptionId.get(editingId) ?? null;
        confirmValidationStatusChange({
          validationId: editingId,
          newStatus: form.status,
          recommendedByAi: aiEval?.recommendedStatus ?? null,
          reason:
            form.results.trim() ||
            form.observations.trim() ||
            `Confirmed via Validation Tracker edit (${original.status} -> ${form.status}).`,
          supportingEvidenceIds: aiEval?.supportingEvidenceIds ?? [],
          contradictoryEvidenceIds: aiEval?.contradictoryEvidenceIds ?? [],
          insightReportId: latestInsightsReport?.id,
        });
      }
      notify('Validation tracker entry updated.');
    } else {
      addValidationItem({
        ideaId: activeIdea.id,
        ...form,
        assumption: form.assumption.trim(),
        hypothesis: form.hypothesis.trim(),
      });
      notify('Assumption added to Validation Tracker.');
    }

    setForm(EMPTY_FORM);
    setEditingId(null);
    setShowForm(false);
  };

  const handleGenerateExperimentsAi = async () => {
    if (!activeIdea) return;
    setIsGeneratingExperiments(true);
    try {
      const headers = await getAuthHeaders();
      const generated = await generateAssumptionsWithAI(activeIdea, headers);
      const existingLower = new Set(items.map((i) => i.assumption.trim().toLowerCase()));
      let added = 0;

      for (const entry of generated) {
        const cleanAssumption = entry.assumption?.trim();
        if (!cleanAssumption || existingLower.has(cleanAssumption.toLowerCase())) {
          continue;
        }
        existingLower.add(cleanAssumption.toLowerCase());
        addValidationItem({
          ideaId: activeIdea.id,
          assumption: cleanAssumption,
          hypothesis: entry.hypothesis?.trim() || 'Testable customer outcome hypothesis.',
          evidenceRequired:
            entry.evidenceRequired?.trim() || 'Direct observation from customer interviews or pilot.',
          experimentDesign: entry.experimentDesign?.trim() || '7-day discovery experiment',
          observations: '',
          results: '',
          confidenceLevel: 'Low',
          nextActions: entry.nextActions?.trim() || 'Run experiment and record observations.',
          status: 'Not tested',
        });
        added += 1;
      }

      if (added > 0) {
        notify(`Added ${added} AI-generated assumptions & 7-day experiments as "Not tested".`);
      } else {
        notify('Generated assumptions are already in your Validation Tracker.', 'info');
      }
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : 'Unable to generate assumptions and experiments right now.';
      notify(msg, 'error');
    } finally {
      setIsGeneratingExperiments(false);
    }
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.2 }}
      className="space-y-6"
    >
      <ActiveIdeaBanner subtitle="Track assumptions, experiment designs, real observations, and evidence status." />

      {activeIdea && (
        <>
          {/* Progress Summary + Chart */}
          <section className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-5 clay-card p-6 flex flex-col justify-between gap-5">
              <div className="space-y-2">
                <div className="flex items-center gap-2 text-xs font-semibold text-[#7865D9]">
                  <ShieldCheck className="h-4 w-4" aria-hidden="true" />
                  <span>Evidence-Based Discipline</span>
                </div>
                <h2 className="font-display text-lg font-bold text-[#25243A]">
                  Validation Progress
                </h2>
                <p className="text-xs text-[#77758D] leading-relaxed">
                  AI outputs never auto-mark assumptions as validated. Change status to &ldquo;Supported&rdquo; or &ldquo;Challenged&rdquo; only after collecting user observations.
                </p>
              </div>

              <div className="space-y-2">
                <div className="flex items-center justify-between text-xs font-semibold">
                  <span className="text-[#25243A]">
                    Evidence-Resolved Assumptions ({testedCount}/{items.length})
                  </span>
                  <span className="font-mono text-[#7865D9] tabular-nums">
                    {evidenceProgressPct}%
                  </span>
                </div>
                <div className="clay-inset h-3 w-full overflow-hidden">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-[#7865D9] to-[#70B99A] transition-all duration-300"
                    style={{ width: `${evidenceProgressPct}%` }}
                  />
                </div>
                {liveScore && (
                  <div className="clay-inset px-3.5 py-2 flex flex-wrap items-center justify-between gap-2 text-xs">
                    <span className="text-[#77758D]">
                      Live Validation Score:{' '}
                      <strong className="font-mono text-[#25243A] tabular-nums">
                        {liveScore.totalScore}/100
                      </strong>{' '}
                      · <strong className="text-[#5D4BC4]">{liveScore.status}</strong>
                    </span>
                    <Link
                      to="/app/reports"
                      className="font-semibold text-[#7865D9] hover:underline"
                    >
                      View breakdown →
                    </Link>
                  </div>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2.5">
                <button
                  type="button"
                  onClick={() => {
                    if (showForm && editingId) {
                      setEditingId(null);
                      setForm(EMPTY_FORM);
                    } else {
                      setShowForm((p) => !p);
                    }
                  }}
                  className="clay-btn-primary inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-semibold"
                >
                  <Plus className="h-4 w-4" aria-hidden="true" />
                  <span>{showForm ? 'Hide Form' : 'Add Assumption & Experiment'}</span>
                </button>
                <button
                  type="button"
                  disabled={isGeneratingExperiments}
                  onClick={handleGenerateExperimentsAi}
                  className="clay-btn-secondary inline-flex items-center justify-center gap-2 px-3.5 py-2.5 text-xs font-semibold whitespace-nowrap disabled:opacity-60"
                >
                  <Sparkles
                    className={`h-4 w-4 text-[#7865D9] ${isGeneratingExperiments ? 'animate-pulse' : ''}`}
                    aria-hidden="true"
                  />
                  <span>
                    {isGeneratingExperiments ? 'Generating...' : 'Generate Experiments (AI)'}
                  </span>
                </button>
                <Link
                  to="/app/interview-insights"
                  className="clay-btn-secondary inline-flex items-center justify-center gap-2 px-3.5 py-2.5 text-xs font-semibold whitespace-nowrap"
                >
                  <BrainCircuit className="h-4 w-4 text-[#7865D9]" aria-hidden="true" />
                  <span>Interview Insights</span>
                </Link>
              </div>
            </div>

            <div className="lg:col-span-7 clay-card p-6 space-y-3">
              <h3 className="font-display text-base font-bold text-[#25243A]">
                Assumptions by Evidence Status
              </h3>
              <div className="h-48 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={statusCounts}
                    margin={{ top: 8, right: 16, left: -18, bottom: 0 }}
                  >
                    <CartesianGrid
                      strokeDasharray="3 3"
                      stroke={isDark ? '#37364C' : '#E2DFF2'}
                      vertical={false}
                    />
                    <XAxis
                      dataKey="status"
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
                      itemStyle={{ color: isDark ? '#F3F0FF' : '#25243A' }}
                      labelStyle={{ color: isDark ? '#A99AF5' : '#7865D9', fontWeight: 600 }}
                    />
                    <Bar dataKey="count" name="Assumptions" radius={[8, 8, 0, 0]} maxBarSize={44}>
                      {statusCounts.map((entry) => (
                        <Cell key={entry.status} fill={entry.color} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          </section>

          {/* Add / Edit Form */}
          {showForm && (
            <form onSubmit={handleSubmit} className="clay-card p-6 space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="font-display text-base font-bold text-[#25243A]">
                  {editingId ? 'Edit Assumption & Evidence' : 'New Validation Assumption'}
                </h3>
                {editingId && (
                  <button
                    type="button"
                    onClick={() => {
                      setEditingId(null);
                      setForm(EMPTY_FORM);
                      setShowForm(false);
                    }}
                    className="text-xs font-semibold text-[#77758D] hover:text-[#25243A]"
                  >
                    Cancel Edit
                  </button>
                )}
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label className="block text-xs font-semibold text-[#25243A]">
                    Assumption *
                  </label>
                  <textarea
                    rows={2}
                    required
                    value={form.assumption}
                    onChange={(e) => setForm({ ...form, assumption: e.target.value })}
                    placeholder="What must be true for this idea to work?"
                    className="clay-input w-full px-3.5 py-2 text-sm resize-y"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="block text-xs font-semibold text-[#25243A]">
                    Falsifiable Hypothesis *
                  </label>
                  <textarea
                    rows={2}
                    required
                    value={form.hypothesis}
                    onChange={(e) => setForm({ ...form, hypothesis: e.target.value })}
                    placeholder="e.g., At least 6 of 10 interviewed users will report losing >3 hrs/week..."
                    className="clay-input w-full px-3.5 py-2 text-sm resize-y"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label className="block text-xs font-semibold text-[#25243A]">
                    Evidence Required
                  </label>
                  <input
                    type="text"
                    value={form.evidenceRequired}
                    onChange={(e) =>
                      setForm({ ...form, evidenceRequired: e.target.value })
                    }
                    placeholder="What concrete threshold proves or disproves this?"
                    className="clay-input w-full px-3.5 py-2 text-sm"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="block text-xs font-semibold text-[#25243A]">
                    Experiment Design
                  </label>
                  <input
                    type="text"
                    value={form.experimentDesign}
                    onChange={(e) =>
                      setForm({ ...form, experimentDesign: e.target.value })
                    }
                    placeholder="e.g., 10 Discovery Interviews, 48-hr Concierge Pilot"
                    className="clay-input w-full px-3.5 py-2 text-sm"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label className="block text-xs font-semibold text-[#25243A]">
                    Direct Observations
                  </label>
                  <textarea
                    rows={2}
                    value={form.observations}
                    onChange={(e) => setForm({ ...form, observations: e.target.value })}
                    placeholder="What actually happened during interviews or tests?"
                    className="clay-input w-full px-3.5 py-2 text-sm resize-y"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="block text-xs font-semibold text-[#25243A]">
                    Measured Results
                  </label>
                  <textarea
                    rows={2}
                    value={form.results}
                    onChange={(e) => setForm({ ...form, results: e.target.value })}
                    placeholder="Quantitative or behavioural outcome observed"
                    className="clay-input w-full px-3.5 py-2 text-sm resize-y"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="space-y-1.5">
                  <label className="block text-xs font-semibold text-[#25243A]">
                    Validation Status
                  </label>
                  <select
                    value={form.status}
                    onChange={(e) =>
                      setForm({ ...form, status: e.target.value as ValidationStatus })
                    }
                    className="clay-input w-full px-3.5 py-2 text-sm"
                  >
                    {VALIDATION_STATUSES.map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="space-y-1.5">
                  <label className="block text-xs font-semibold text-[#25243A]">
                    Evidence Confidence Level
                  </label>
                  <select
                    value={form.confidenceLevel}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        confidenceLevel: e.target.value as ConfidenceLevel,
                      })
                    }
                    className="clay-input w-full px-3.5 py-2 text-sm"
                  >
                    <option value="Low">Low</option>
                    <option value="Medium">Medium</option>
                    <option value="High">High</option>
                  </select>
                </div>
                <div className="space-y-1.5">
                  <label className="block text-xs font-semibold text-[#25243A]">
                    Next Actions
                  </label>
                  <input
                    type="text"
                    value={form.nextActions}
                    onChange={(e) => setForm({ ...form, nextActions: e.target.value })}
                    placeholder="Immediate next step"
                    className="clay-input w-full px-3.5 py-2 text-sm"
                  />
                </div>
              </div>

              <div className="flex justify-end gap-3 pt-1">
                <button
                  type="button"
                  onClick={() => {
                    setShowForm(false);
                    setEditingId(null);
                    setForm(EMPTY_FORM);
                  }}
                  className="clay-btn-secondary px-4 py-2 text-sm font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="clay-btn-primary px-5 py-2 text-sm font-semibold"
                >
                  {editingId ? 'Save Changes' : 'Save Assumption'}
                </button>
              </div>
            </form>
          )}

          {/* Filter & Search */}
          {items.length > 0 && (
            <div className="clay-panel p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2">
                {(['All', ...VALIDATION_STATUSES] as const).map((status) => (
                  <button
                    key={status}
                    type="button"
                    onClick={() => setStatusFilter(status)}
                    className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition-all whitespace-nowrap ${
                      statusFilter === status
                        ? 'clay-btn-primary'
                        : 'bg-white/75 text-[#77758D] hover:text-[#25243A]'
                    }`}
                  >
                    {status}
                  </button>
                ))}
              </div>

              <div className="relative w-full lg:w-72">
                <Search
                  className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-[#77758D]"
                  aria-hidden="true"
                />
                <input
                  type="search"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search assumptions or results..."
                  className="clay-input w-full pl-9 pr-3 py-2 text-xs"
                />
              </div>
            </div>
          )}

          {/* Tracker List */}
          {items.length === 0 ? (
            <EmptyState
              icon={CheckSquare}
              title="No assumptions tracked for this idea yet"
              description="Document risky assumptions manually or send them from the AI Analysis page, then track experiments and observations."
              actionLabel="Add First Assumption"
              onAction={() => setShowForm(true)}
            />
          ) : filteredItems.length === 0 ? (
            <div className="clay-card p-8 text-center text-sm text-[#77758D]">
              No assumptions match the current filter or search query.
            </div>
          ) : (
            <div className="space-y-4">
              {filteredItems.map((item) => {
                const aiEval = evaluationByAssumptionId.get(item.id) ?? null;
                const audits = auditsByValidationId.get(item.id) ?? [];

                return (
                  <article key={item.id} className="clay-card p-6 space-y-4">
                    <div className="flex flex-col md:flex-row md:items-start justify-between gap-3">
                      <div className="space-y-1.5 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span
                            className={`rounded-lg px-2.5 py-0.5 text-xs font-semibold ${
                              STATUS_STYLE[item.status].badge
                            }`}
                          >
                            {item.status}
                          </span>
                          <span className="text-xs text-[#77758D]">
                            Confidence: <strong className="text-[#25243A]">{item.confidenceLevel}</strong>
                          </span>
                          {aiEval && (
                            <span className="text-xs text-[#7865D9] font-medium tabular-nums">
                              · AI Interview Review: {aiEval.recommendedStatus} (
                              {aiEval.supportingParticipants.length} support /{' '}
                              {aiEval.contradictingParticipants.length} contradict)
                            </span>
                          )}
                        </div>
                        <h3 className="font-display text-base font-bold text-[#25243A]">
                          {item.assumption}
                        </h3>
                        <p className="text-xs text-[#77758D] leading-relaxed">
                          <strong className="text-[#25243A]">Hypothesis:</strong> {item.hypothesis}
                        </p>
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => handleEdit(item)}
                          aria-label="Edit assumption"
                          className="rounded-xl p-2 text-[#77758D] hover:bg-[#EBEAF5] hover:text-[#25243A]"
                        >
                          <Edit3 className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeleteTarget(item)}
                          aria-label="Delete assumption"
                          className="rounded-xl p-2 text-[#77758D] hover:bg-rose-50 hover:text-rose-700"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3 text-xs">
                      <div className="clay-inset p-3.5 space-y-1">
                        <span className="font-semibold text-[#7865D9]">Experiment &amp; Evidence Required</span>
                        <p className="text-[#25243A] leading-relaxed">
                          {item.experimentDesign || 'Not specified'}
                        </p>
                        {item.evidenceRequired && (
                          <p className="text-[#77758D]">Target: {item.evidenceRequired}</p>
                        )}
                      </div>
                      <div className="clay-inset p-3.5 space-y-1">
                        <span className="font-semibold text-[#1F6B4E]">Observations &amp; Results</span>
                        <p className="text-[#25243A] leading-relaxed">
                          {item.observations || 'No observations recorded yet.'}
                        </p>
                        {item.results && (
                          <p className="text-[#77758D]">Outcome: {item.results}</p>
                        )}
                      </div>
                      <div className="clay-inset p-3.5 space-y-1">
                        <span className="font-semibold text-[#7A5210]">Next Actions</span>
                        <p className="text-[#25243A] leading-relaxed">
                          {item.nextActions || 'Define next validation step.'}
                        </p>
                      </div>
                    </div>

                    {/* Audit Trail History */}
                    {audits.length > 0 && (
                      <div className="clay-panel p-3.5 space-y-1.5 text-xs">
                        <div className="flex items-center gap-1.5 font-semibold text-[#1F6B4E]">
                          <History className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Status Confirmation Audit Trail ({audits.length})</span>
                        </div>
                        {audits.slice(0, 3).map((entry) => (
                          <p key={entry.id} className="text-[#77758D]">
                            <strong className="text-[#25243A]">
                              {entry.previousStatus} → {entry.newStatus}
                            </strong>{' '}
                            confirmed by {entry.confirmedBy} on{' '}
                            {new Date(entry.confirmedAt).toLocaleString()}
                            {entry.reason ? ` — "${entry.reason}"` : ''}
                          </p>
                        ))}
                      </div>
                    )}

                    {/* Quick Status Selector (Requires Confirmation) */}
                    <div className="flex flex-wrap items-center gap-2 pt-1">
                      <span className="text-xs font-semibold text-[#77758D] mr-1">
                        Confirm status change:
                      </span>
                      {VALIDATION_STATUSES.map((st) => (
                        <button
                          key={st}
                          type="button"
                          onClick={() => {
                            if (st !== item.status) {
                              setConfirmStatusModal({
                                item,
                                targetStatus: st,
                                evaluation: aiEval,
                              });
                            }
                          }}
                          className={`px-3 py-1 rounded-xl text-xs font-semibold transition-all whitespace-nowrap ${
                            item.status === st
                              ? 'clay-btn-primary'
                              : 'clay-btn-secondary text-[#77758D]'
                          }`}
                        >
                          {st}
                        </button>
                      ))}
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </>
      )}

      <AssumptionConfirmationModal
        open={Boolean(confirmStatusModal)}
        validationItem={confirmStatusModal?.item ?? null}
        evaluation={confirmStatusModal?.evaluation ?? null}
        evidenceById={evidenceById}
        confirmerLabel={confirmerLabel}
        initialTargetStatus={confirmStatusModal?.targetStatus}
        onClose={() => setConfirmStatusModal(null)}
        onConfirm={({ newStatus, reason }) => {
          if (!confirmStatusModal) return;
          confirmValidationStatusChange({
            validationId: confirmStatusModal.item.id,
            newStatus,
            recommendedByAi: confirmStatusModal.evaluation?.recommendedStatus ?? null,
            reason,
            supportingEvidenceIds:
              confirmStatusModal.evaluation?.supportingEvidenceIds ?? [],
            contradictoryEvidenceIds:
              confirmStatusModal.evaluation?.contradictoryEvidenceIds ?? [],
            insightReportId: latestInsightsReport?.id,
          });
          notify(`Confirmed status "${newStatus}" and logged audit entry.`);
          setConfirmStatusModal(null);
        }}
      />

      <ConfirmModal
        open={Boolean(deleteTarget)}
        title="Delete validation entry?"
        description={
          deleteTarget
            ? `Remove assumption "${deleteTarget.assumption}" and its logged results?`
            : ''
        }
        confirmLabel="Delete"
        onCancel={() => setDeleteTarget(null)}
        onConfirm={() => {
          if (deleteTarget) {
            deleteValidationItem(deleteTarget.id);
            notify('Assumption removed from Validation Tracker.');
            setDeleteTarget(null);
          }
        }}
      />
    </motion.div>
  );
}
