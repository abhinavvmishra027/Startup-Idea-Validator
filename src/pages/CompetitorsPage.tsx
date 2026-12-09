import { Edit3, Plus, Sparkles, Swords, Trash2 } from 'lucide-react';
import { motion } from 'motion/react';
import { useMemo, useState, type FormEvent } from 'react';
import {
  CartesianGrid,
  ReferenceLine,
  ResponsiveContainer,
  Scatter,
  ScatterChart,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { ActiveIdeaBanner } from '../components/common/ActiveIdeaBanner';
import { ConfirmModal } from '../components/common/ConfirmModal';
import { EmptyState } from '../components/common/EmptyState';
import { useTheme } from '../context/ThemeContext';
import { useValidator } from '../context/ValidatorContext';
import { generateCompetitorsWithAI } from '../services/analysisService';
import type { CompetitorEntry } from '../types/validator';

interface CompetitorFormState {
  name: string;
  productDescription: string;
  targetCustomers: string;
  pricingInfo: string;
  strengths: string;
  weaknesses: string;
  differentiation: string;
  priceScore: number;
  focusScore: number;
}

const EMPTY_FORM: CompetitorFormState = {
  name: '',
  productDescription: '',
  targetCustomers: '',
  pricingInfo: '',
  strengths: '',
  weaknesses: '',
  differentiation: '',
  priceScore: 5,
  focusScore: 5,
};

export function CompetitorsPage() {
  const {
    db,
    activeIdea,
    addCompetitor,
    updateCompetitor,
    deleteCompetitor,
    getAuthHeaders,
    notify,
  } = useValidator();
  const { isDark } = useTheme();

  const [form, setForm] = useState<CompetitorFormState>(EMPTY_FORM);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<CompetitorEntry | null>(null);
  const [isSuggestingAi, setIsSuggestingAi] = useState(false);
  const [landscapeNote, setLandscapeNote] = useState<string | null>(null);

  const competitors = useMemo(
    () =>
      activeIdea
        ? db.competitors.filter((c) => c.ideaId === activeIdea.id)
        : [],
    [db.competitors, activeIdea]
  );

  const scatterData = useMemo(
    () =>
      competitors.map((c) => ({
        x: c.priceScore,
        y: c.focusScore,
        name: c.name,
        pricing: c.pricingInfo,
        differentiation: c.differentiation,
      })),
    [competitors]
  );

  const handleEdit = (entry: CompetitorEntry) => {
    setForm({
      name: entry.name,
      productDescription: entry.productDescription,
      targetCustomers: entry.targetCustomers,
      pricingInfo: entry.pricingInfo,
      strengths: entry.strengths,
      weaknesses: entry.weaknesses,
      differentiation: entry.differentiation,
      priceScore: entry.priceScore,
      focusScore: entry.focusScore,
    });
    setEditingId(entry.id);
    setShowForm(true);
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!activeIdea) return;
    if (!form.name.trim() || !form.productDescription.trim()) {
      notify('Please provide competitor name and product description.', 'error');
      return;
    }

    if (editingId) {
      updateCompetitor(editingId, {
        ...form,
        name: form.name.trim(),
        productDescription: form.productDescription.trim(),
      });
      notify(`Updated "${form.name.trim()}".`);
    } else {
      addCompetitor({
        ideaId: activeIdea.id,
        ...form,
        name: form.name.trim(),
        productDescription: form.productDescription.trim(),
      });
      notify(`Added competitor "${form.name.trim()}".`);
    }

    setForm(EMPTY_FORM);
    setEditingId(null);
    setShowForm(false);
  };

  const handleSuggestCompetitorsAi = async () => {
    if (!activeIdea) return;
    setIsSuggestingAi(true);
    try {
      const headers = await getAuthHeaders();
      const existingNames = competitors.map((c) => c.name);
      const result = await generateCompetitorsWithAI(activeIdea, existingNames, headers);
      const existingLower = new Set(existingNames.map((n) => n.trim().toLowerCase()));
      const fresh = result.competitors.filter(
        (c) => !existingLower.has(c.name.trim().toLowerCase())
      );

      for (const comp of fresh) {
        addCompetitor({
          ideaId: activeIdea.id,
          ...comp,
        });
      }

      if (result.landscapeNote) {
        setLandscapeNote(result.landscapeNote);
      }

      if (fresh.length > 0) {
        notify(`Added ${fresh.length} AI-suggested competitors/alternatives to research.`);
      } else {
        notify('Suggested alternatives are already in your competitor table.', 'info');
      }
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : 'Unable to suggest competitors right now.';
      notify(msg, 'error');
    } finally {
      setIsSuggestingAi(false);
    }
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.2 }}
      className="space-y-6"
    >
      <ActiveIdeaBanner subtitle="Record real alternatives and competitors you have directly observed or researched." />

      {activeIdea && (
        <>
          <section className="clay-card p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-1">
              <h2 className="font-display text-lg font-bold text-[#25243A]">
                Competitor &amp; Alternative Research
              </h2>
              <p className="text-xs text-[#77758D]">
                Manually entered research for <span className="font-semibold text-[#25243A]">{activeIdea.name}</span> — compare pricing, strengths, weaknesses, and positioning.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2.5 shrink-0">
              <button
                type="button"
                disabled={isSuggestingAi}
                onClick={handleSuggestCompetitorsAi}
                className="clay-btn-secondary inline-flex items-center gap-2 px-3.5 py-2.5 text-xs font-semibold whitespace-nowrap disabled:opacity-60"
              >
                <Sparkles
                  className={`h-4 w-4 text-[#7865D9] ${isSuggestingAi ? 'animate-pulse' : ''}`}
                  aria-hidden="true"
                />
                <span>{isSuggestingAi ? 'Researching...' : 'Suggest Competitors (AI)'}</span>
              </button>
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
                className="clay-btn-primary inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold whitespace-nowrap shrink-0"
              >
                <Plus className="h-4 w-4" aria-hidden="true" />
                <span>{showForm ? 'Hide Form' : 'Add Competitor'}</span>
              </button>
            </div>
          </section>

          {landscapeNote && (
            <div className="clay-panel px-5 py-3.5 flex items-start justify-between gap-3 text-xs text-[#25243A]">
              <p className="leading-relaxed">
                <strong className="text-[#7865D9]">AI Research Note:</strong> {landscapeNote}
              </p>
              <button
                type="button"
                onClick={() => setLandscapeNote(null)}
                className="text-[#77758D] hover:text-[#25243A] font-semibold shrink-0"
              >
                Dismiss
              </button>
            </div>
          )}

          {showForm && (
            <form onSubmit={handleSubmit} className="clay-card p-6 space-y-5">
              <div className="flex items-center justify-between">
                <h3 className="font-display text-base font-bold text-[#25243A]">
                  {editingId ? 'Edit Competitor Entry' : 'New Competitor / Alternative'}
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
                    Competitor / Alternative Name *
                  </label>
                  <input
                    type="text"
                    required
                    value={form.name}
                    onChange={(e) => setForm({ ...form, name: e.target.value })}
                    placeholder="e.g., LabArchives, Google Sheets, Local Rental Desk"
                    className="clay-input w-full px-3.5 py-2.5 text-sm"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="block text-xs font-semibold text-[#25243A]">
                    Pricing Info
                  </label>
                  <input
                    type="text"
                    value={form.pricingInfo}
                    onChange={(e) => setForm({ ...form, pricingInfo: e.target.value })}
                    placeholder="e.g., Free, $19/mo, 15% per booking"
                    className="clay-input w-full px-3.5 py-2.5 text-sm"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label className="block text-xs font-semibold text-[#25243A]">
                    Product Description *
                  </label>
                  <textarea
                    rows={2}
                    required
                    value={form.productDescription}
                    onChange={(e) => setForm({ ...form, productDescription: e.target.value })}
                    placeholder="What does this alternative actually do?"
                    className="clay-input w-full px-3.5 py-2 text-sm resize-y"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="block text-xs font-semibold text-[#25243A]">
                    Target Customers
                  </label>
                  <textarea
                    rows={2}
                    value={form.targetCustomers}
                    onChange={(e) => setForm({ ...form, targetCustomers: e.target.value })}
                    placeholder="Who primarily uses this alternative today?"
                    className="clay-input w-full px-3.5 py-2 text-sm resize-y"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="space-y-1.5">
                  <label className="block text-xs font-semibold text-[#25243A]">Strengths</label>
                  <textarea
                    rows={2}
                    value={form.strengths}
                    onChange={(e) => setForm({ ...form, strengths: e.target.value })}
                    placeholder="Why do users stick with it?"
                    className="clay-input w-full px-3.5 py-2 text-sm resize-y"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="block text-xs font-semibold text-[#25243A]">Weaknesses</label>
                  <textarea
                    rows={2}
                    value={form.weaknesses}
                    onChange={(e) => setForm({ ...form, weaknesses: e.target.value })}
                    placeholder="Where does it frustrate users?"
                    className="clay-input w-full px-3.5 py-2 text-sm resize-y"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="block text-xs font-semibold text-[#25243A]">
                    Our Differentiation Hypothesis
                  </label>
                  <textarea
                    rows={2}
                    value={form.differentiation}
                    onChange={(e) => setForm({ ...form, differentiation: e.target.value })}
                    placeholder="How does your idea differ meaningfully?"
                    className="clay-input w-full px-3.5 py-2 text-sm resize-y"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6 clay-inset p-4">
                <div className="space-y-2">
                  <div className="flex justify-between text-xs font-semibold text-[#25243A]">
                    <span>Cost / Pricing Tier (1 = Free/Low, 10 = Enterprise)</span>
                    <span className="font-mono text-[#7865D9]">{form.priceScore}/10</span>
                  </div>
                  <input
                    type="range"
                    min={1}
                    max={10}
                    value={form.priceScore}
                    onChange={(e) => setForm({ ...form, priceScore: Number(e.target.value) })}
                    className="w-full accent-[#7865D9]"
                  />
                </div>
                <div className="space-y-2">
                  <div className="flex justify-between text-xs font-semibold text-[#25243A]">
                    <span>Market Focus (1 = Broad/General, 10 = Niche Specialist)</span>
                    <span className="font-mono text-[#7865D9]">{form.focusScore}/10</span>
                  </div>
                  <input
                    type="range"
                    min={1}
                    max={10}
                    value={form.focusScore}
                    onChange={(e) => setForm({ ...form, focusScore: Number(e.target.value) })}
                    className="w-full accent-[#7865D9]"
                  />
                </div>
              </div>

              <div className="flex justify-end gap-3">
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
                  {editingId ? 'Save Changes' : 'Save Competitor'}
                </button>
              </div>
            </form>
          )}

          {competitors.length === 0 ? (
            <EmptyState
              icon={Swords}
              title="No competitors logged for this idea yet"
              description="Add direct products, manual spreadsheets, or status-quo workarounds that target users rely on today."
              actionLabel="Add First Competitor"
              onAction={() => setShowForm(true)}
            />
          ) : (
            <>
              {/* Positioning Matrix */}
              <section className="clay-card p-6 space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div>
                    <h3 className="font-display text-base font-bold text-[#25243A]">
                      Visual Positioning Matrix
                    </h3>
                    <p className="text-xs text-[#77758D]">
                      Price Tier (X-axis: 1 Free/Low → 10 Enterprise) vs. Market Focus (Y-axis: 1 Broad → 10 Niche)
                    </p>
                  </div>
                </div>

                <div className="h-72 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <ScatterChart margin={{ top: 16, right: 24, bottom: 16, left: 0 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke={isDark ? '#37364C' : '#E2DFF2'} />
                      <XAxis
                        type="number"
                        dataKey="x"
                        name="Price Tier"
                        domain={[0, 10]}
                        tick={{ fontSize: 12, fill: isDark ? '#B0ADC5' : '#77758D' }}
                        axisLine={false}
                      />
                      <YAxis
                        type="number"
                        dataKey="y"
                        name="Niche Focus"
                        domain={[0, 10]}
                        tick={{ fontSize: 12, fill: isDark ? '#B0ADC5' : '#77758D' }}
                        axisLine={false}
                      />
                      <ReferenceLine
                        x={5}
                        stroke={isDark ? '#4F4D6B' : '#C8C3E6'}
                        strokeDasharray="4 4"
                      />
                      <ReferenceLine
                        y={5}
                        stroke={isDark ? '#4F4D6B' : '#C8C3E6'}
                        strokeDasharray="4 4"
                      />
                      <Tooltip
                        cursor={{ strokeDasharray: '3 3' }}
                        content={({ active, payload }) => {
                          if (!active || !payload?.length) return null;
                          const item = payload[0].payload as (typeof scatterData)[number];
                          return (
                            <div className="clay-card p-3 max-w-xs space-y-1 text-xs">
                              <p className="font-display font-bold text-[#25243A]">{item.name}</p>
                              <p className="text-[#7865D9] font-medium">
                                Pricing: {item.pricing || 'Not set'} · Price {item.x}/10 · Focus {item.y}/10
                              </p>
                              {item.differentiation && (
                                <p className="text-[#77758D]">{item.differentiation}</p>
                              )}
                            </div>
                          );
                        }}
                      />
                      <Scatter
                        name="Competitors"
                        data={scatterData}
                        fill={isDark ? '#A99AF5' : '#7865D9'}
                      />
                    </ScatterChart>
                  </ResponsiveContainer>
                </div>
              </section>

              {/* Comparison Table */}
              <section className="clay-card p-6 space-y-4">
                <h3 className="font-display text-base font-bold text-[#25243A]">
                  Competitor Comparison Table ({competitors.length})
                </h3>
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse min-w-[780px]">
                    <thead>
                      <tr className="border-b border-[#7865D9]/15 text-xs font-semibold text-[#77758D]">
                        <th className="py-3 pr-4">Competitor</th>
                        <th className="py-3 pr-4">Target &amp; Pricing</th>
                        <th className="py-3 pr-4">Strengths</th>
                        <th className="py-3 pr-4">Weaknesses</th>
                        <th className="py-3 pr-4">Differentiation</th>
                        <th className="py-3 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#7865D9]/10 text-xs text-[#25243A]">
                      {competitors.map((comp) => (
                        <tr key={comp.id} className="align-top">
                          <td className="py-4 pr-4 max-w-[180px]">
                            <div className="font-display font-bold text-sm text-[#25243A]">
                              {comp.name}
                            </div>
                            <p className="text-[#77758D] mt-1 leading-relaxed">
                              {comp.productDescription}
                            </p>
                          </td>
                          <td className="py-4 pr-4 max-w-[170px] space-y-1">
                            <div className="font-semibold text-[#7865D9]">
                              {comp.pricingInfo || 'Not specified'}
                            </div>
                            <p className="text-[#77758D]">{comp.targetCustomers || '—'}</p>
                          </td>
                          <td className="py-4 pr-4 max-w-[180px] text-[#25243A] leading-relaxed">
                            {comp.strengths || '—'}
                          </td>
                          <td className="py-4 pr-4 max-w-[180px] text-[#77758D] leading-relaxed">
                            {comp.weaknesses || '—'}
                          </td>
                          <td className="py-4 pr-4 max-w-[190px] text-[#1F6B4E] leading-relaxed">
                            {comp.differentiation || '—'}
                          </td>
                          <td className="py-4 text-right whitespace-nowrap">
                            <div className="inline-flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => handleEdit(comp)}
                                aria-label={`Edit ${comp.name}`}
                                className="rounded-xl p-2 text-[#77758D] hover:bg-[#EBEAF5] hover:text-[#25243A]"
                              >
                                <Edit3 className="h-4 w-4" />
                              </button>
                              <button
                                type="button"
                                onClick={() => setDeleteTarget(comp)}
                                aria-label={`Delete ${comp.name}`}
                                className="rounded-xl p-2 text-[#77758D] hover:bg-rose-50 hover:text-rose-700"
                              >
                                <Trash2 className="h-4 w-4" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </section>
            </>
          )}
        </>
      )}

      <ConfirmModal
        open={Boolean(deleteTarget)}
        title="Delete competitor entry?"
        description={
          deleteTarget
            ? `Remove "${deleteTarget.name}" from your competitor comparison table?`
            : ''
        }
        confirmLabel="Delete"
        onCancel={() => setDeleteTarget(null)}
        onConfirm={() => {
          if (deleteTarget) {
            deleteCompetitor(deleteTarget.id);
            notify(`Removed "${deleteTarget.name}".`);
            setDeleteTarget(null);
          }
        }}
      />
    </motion.div>
  );
}
