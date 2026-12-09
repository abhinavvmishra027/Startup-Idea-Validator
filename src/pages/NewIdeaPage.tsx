import {
  AlertCircle,
  Check,
  RotateCcw,
  Save,
  Sparkles,
} from 'lucide-react';
import { motion } from 'motion/react';
import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { TooltipHint } from '../components/common/EmptyState';
import { useValidator } from '../context/ValidatorContext';
import { loadIdeaDraft, saveIdeaDraft } from '../services/storageService';
import { INDUSTRIES } from '../types/validator';

const MAX_LONG_TEXT = 600;

export function NewIdeaPage() {
  const { id: editId } = useParams<{ id?: string }>();
  const { db, createIdea, updateIdea, setActiveIdeaId, notify } = useValidator();
  const navigate = useNavigate();

  const existingIdea = editId ? db.ideas.find((i) => i.id === editId) ?? null : null;
  const isEditing = Boolean(existingIdea);

  const [name, setName] = useState('');
  const [industry, setIndustry] = useState<string>(INDUSTRIES[0]);
  const [problemDescription, setProblemDescription] = useState('');
  const [targetAudience, setTargetAudience] = useState('');
  const [proposedSolution, setProposedSolution] = useState('');
  const [currentAlternatives, setCurrentAlternatives] = useState('');
  const [whyImportant, setWhyImportant] = useState('');
  const [geographicMarket, setGeographicMarket] = useState('');

  const [errors, setErrors] = useState<Record<string, string>>({});
  const [draftSavedAt, setDraftSavedAt] = useState<string | null>(null);

  // Load either existing idea (edit mode) or autosaved draft (create mode)
  useEffect(() => {
    if (existingIdea) {
      setName(existingIdea.name);
      setIndustry(existingIdea.industry);
      setProblemDescription(existingIdea.problemDescription);
      setTargetAudience(existingIdea.targetAudience);
      setProposedSolution(existingIdea.proposedSolution);
      setCurrentAlternatives(existingIdea.currentAlternatives);
      setWhyImportant(existingIdea.whyImportant);
      setGeographicMarket(existingIdea.geographicMarket);
      return;
    }

    const draft = loadIdeaDraft();
    if (draft) {
      setName(draft.name || '');
      setIndustry(draft.industry || INDUSTRIES[0]);
      setProblemDescription(draft.problemDescription || '');
      setTargetAudience(draft.targetAudience || '');
      setProposedSolution(draft.proposedSolution || '');
      setCurrentAlternatives(draft.currentAlternatives || '');
      setWhyImportant(draft.whyImportant || '');
      setGeographicMarket(draft.geographicMarket || '');
      setDraftSavedAt(draft.savedAt);
    }
  }, [existingIdea]);

  // Autosave draft in create mode
  useEffect(() => {
    if (isEditing) return;
    const hasContent =
      name.trim() ||
      problemDescription.trim() ||
      targetAudience.trim() ||
      proposedSolution.trim() ||
      currentAlternatives.trim();
    if (!hasContent) return;

    const timer = window.setTimeout(() => {
      const now = new Date().toISOString();
      saveIdeaDraft({
        name,
        industry,
        problemDescription,
        targetAudience,
        proposedSolution,
        currentAlternatives,
        whyImportant,
        geographicMarket,
        savedAt: now,
      });
      setDraftSavedAt(now);
    }, 450);

    return () => window.clearTimeout(timer);
  }, [
    isEditing,
    name,
    industry,
    problemDescription,
    targetAudience,
    proposedSolution,
    currentAlternatives,
    whyImportant,
    geographicMarket,
  ]);

  const validate = (): boolean => {
    const next: Record<string, string> = {};
    if (name.trim().length < 3) {
      next.name = 'Enter a startup idea name (at least 3 characters).';
    }
    if (problemDescription.trim().length < 20) {
      next.problemDescription =
        'Describe the problem in at least 20 characters so assumptions can be identified.';
    }
    if (targetAudience.trim().length < 5) {
      next.targetAudience = 'Specify who experiences this problem.';
    }
    if (proposedSolution.trim().length < 15) {
      next.proposedSolution = 'Briefly describe your proposed solution.';
    }
    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const handleSave = (goToAnalysis: boolean) => {
    if (!validate()) {
      notify('Please fix the highlighted form fields.', 'error');
      return;
    }

    const payload = {
      name,
      industry,
      problemDescription,
      targetAudience,
      proposedSolution,
      currentAlternatives,
      whyImportant,
      geographicMarket,
    };

    if (isEditing && existingIdea) {
      updateIdea(existingIdea.id, payload);
      setActiveIdeaId(existingIdea.id);
      notify(`Updated "${name.trim()}" across workspace.`, 'success');
      navigate(goToAnalysis ? '/app/analysis' : '/app/ideas');
    } else {
      const created = createIdea(payload);
      saveIdeaDraft(null);
      setDraftSavedAt(null);
      notify(`Saved "${created.name}" to My Startup Ideas.`, 'success');
      navigate(goToAnalysis ? '/app/analysis' : '/app/ideas');
    }
  };

  const handleClear = () => {
    setName('');
    setIndustry(INDUSTRIES[0]);
    setProblemDescription('');
    setTargetAudience('');
    setProposedSolution('');
    setCurrentAlternatives('');
    setWhyImportant('');
    setGeographicMarket('');
    setErrors({});
    if (!isEditing) {
      saveIdeaDraft(null);
      setDraftSavedAt(null);
    }
    notify('Form cleared.', 'info');
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.2 }}
      className="space-y-6"
    >
      <div className="clay-card p-6 sm:p-8 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <h2 className="font-display text-xl sm:text-2xl font-bold text-[#25243A]">
              {isEditing ? `Edit Idea: ${existingIdea?.name}` : 'Startup Idea Input'}
            </h2>
            <TooltipHint text="Capture the core problem and target user clearly first. This feeds your Problem Canvas, Analysis, Interview Plan, and Report." />
          </div>
          <p className="text-sm text-[#77758D]">
            Structured fields keep your investigation grounded in real user problems rather than vague features.
          </p>
        </div>

        {!isEditing && draftSavedAt && (
          <div className="clay-inset px-3.5 py-2 inline-flex items-center gap-2 text-xs font-medium text-[#1F6B4E] shrink-0">
            <Check className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Draft autosaved</span>
          </div>
        )}
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          handleSave(false);
        }}
        className="space-y-6"
      >
        {/* Section 1: Identity & Market */}
        <section className="clay-card p-6 space-y-5">
          <div className="border-b border-[#EBEAF5] pb-3">
            <h3 className="font-display text-base font-bold text-[#25243A]">
              01. Idea Identity &amp; Market Scope
            </h3>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            <div className="space-y-1.5">
              <label htmlFor="siv-name" className="block text-xs font-semibold text-[#25243A]">
                1. Startup idea name *
              </label>
              <input
                id="siv-name"
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g., Campus Lab & Equipment Exchange"
                className="clay-input w-full px-3.5 py-2.5 text-sm"
              />
              {errors.name && (
                <p className="text-xs text-rose-700 flex items-center gap-1">
                  <AlertCircle className="h-3.5 w-3.5" />
                  <span>{errors.name}</span>
                </p>
              )}
            </div>

            <div className="space-y-1.5">
              <label htmlFor="siv-industry" className="block text-xs font-semibold text-[#25243A]">
                2. Industry *
              </label>
              <select
                id="siv-industry"
                value={industry}
                onChange={(e) => setIndustry(e.target.value)}
                className="clay-input w-full px-3.5 py-2.5 text-sm"
              >
                {INDUSTRIES.map((ind) => (
                  <option key={ind} value={ind}>
                    {ind}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <label htmlFor="siv-geo" className="block text-xs font-semibold text-[#25243A]">
                8. Geographic target market
              </label>
              <input
                id="siv-geo"
                type="text"
                value={geographicMarket}
                onChange={(e) => setGeographicMarket(e.target.value)}
                placeholder="e.g., Tier-1 Engineering Colleges in India"
                className="clay-input w-full px-3.5 py-2.5 text-sm"
              />
            </div>
          </div>
        </section>

        {/* Section 2: Problem & Target Audience */}
        <section className="clay-card p-6 space-y-5">
          <div className="border-b border-[#EBEAF5] pb-3">
            <h3 className="font-display text-base font-bold text-[#25243A]">
              02. Problem &amp; Customer Focus
            </h3>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <label
                  htmlFor="siv-problem"
                  className="block text-xs font-semibold text-[#25243A]"
                >
                  3. Problem description *
                </label>
                <span className="font-mono text-xs text-[#77758D] tabular-nums">
                  {problemDescription.length}/{MAX_LONG_TEXT}
                </span>
              </div>
              <textarea
                id="siv-problem"
                rows={4}
                maxLength={MAX_LONG_TEXT}
                value={problemDescription}
                onChange={(e) => setProblemDescription(e.target.value)}
                placeholder="What exact problem occurs, how often does it happen, and what concrete friction or cost does it create?"
                className="clay-input w-full px-3.5 py-2.5 text-sm leading-relaxed"
              />
              {errors.problemDescription && (
                <p className="text-xs text-rose-700 flex items-center gap-1">
                  <AlertCircle className="h-3.5 w-3.5" />
                  <span>{errors.problemDescription}</span>
                </p>
              )}
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <label
                  htmlFor="siv-audience"
                  className="block text-xs font-semibold text-[#25243A]"
                >
                  4. Target audience *
                </label>
                <span className="font-mono text-xs text-[#77758D] tabular-nums">
                  {targetAudience.length}/300
                </span>
              </div>
              <textarea
                id="siv-audience"
                rows={4}
                maxLength={300}
                value={targetAudience}
                onChange={(e) => setTargetAudience(e.target.value)}
                placeholder="Define a specific reachable user segment (avoid saying 'everyone')."
                className="clay-input w-full px-3.5 py-2.5 text-sm leading-relaxed"
              />
              {errors.targetAudience && (
                <p className="text-xs text-rose-700 flex items-center gap-1">
                  <AlertCircle className="h-3.5 w-3.5" />
                  <span>{errors.targetAudience}</span>
                </p>
              )}
            </div>
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <label htmlFor="siv-why" className="block text-xs font-semibold text-[#25243A]">
                7. Why is this problem important?
              </label>
              <span className="font-mono text-xs text-[#77758D] tabular-nums">
                {whyImportant.length}/400
              </span>
            </div>
            <textarea
              id="siv-why"
              rows={2}
              maxLength={400}
              value={whyImportant}
              onChange={(e) => setWhyImportant(e.target.value)}
              placeholder="Explain why solving this matters right now (financial cost, wasted hours, compliance risk, etc.)."
              className="clay-input w-full px-3.5 py-2.5 text-sm leading-relaxed"
            />
          </div>
        </section>

        {/* Section 3: Solution & Alternatives */}
        <section className="clay-card p-6 space-y-5">
          <div className="border-b border-[#EBEAF5] pb-3">
            <h3 className="font-display text-base font-bold text-[#25243A]">
              03. Proposed Solution &amp; Current Alternatives
            </h3>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <label
                  htmlFor="siv-solution"
                  className="block text-xs font-semibold text-[#25243A]"
                >
                  5. Proposed solution *
                </label>
                <span className="font-mono text-xs text-[#77758D] tabular-nums">
                  {proposedSolution.length}/{MAX_LONG_TEXT}
                </span>
              </div>
              <textarea
                id="siv-solution"
                rows={4}
                maxLength={MAX_LONG_TEXT}
                value={proposedSolution}
                onChange={(e) => setProposedSolution(e.target.value)}
                placeholder="Describe the simplest solution hypothesis that resolves the problem."
                className="clay-input w-full px-3.5 py-2.5 text-sm leading-relaxed"
              />
              {errors.proposedSolution && (
                <p className="text-xs text-rose-700 flex items-center gap-1">
                  <AlertCircle className="h-3.5 w-3.5" />
                  <span>{errors.proposedSolution}</span>
                </p>
              )}
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <label
                  htmlFor="siv-alternatives"
                  className="block text-xs font-semibold text-[#25243A]"
                >
                  6. Current alternatives
                </label>
                <span className="font-mono text-xs text-[#77758D] tabular-nums">
                  {currentAlternatives.length}/400
                </span>
              </div>
              <textarea
                id="siv-alternatives"
                rows={4}
                maxLength={400}
                value={currentAlternatives}
                onChange={(e) => setCurrentAlternatives(e.target.value)}
                placeholder="What do users rely on today? (e.g., spreadsheets, WhatsApp groups, campus bookstore, doing nothing)."
                className="clay-input w-full px-3.5 py-2.5 text-sm leading-relaxed"
              />
            </div>
          </div>
        </section>

        {/* Actions */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            onClick={handleClear}
            className="clay-btn-secondary inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium text-[#77758D]"
          >
            <RotateCcw className="h-4 w-4" aria-hidden="true" />
            <span>Clear Form</span>
          </button>

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="submit"
              className="clay-btn-secondary inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold"
            >
              <Save className="h-4 w-4 text-[#7865D9]" aria-hidden="true" />
              <span>{isEditing ? 'Save Changes' : 'Save Idea'}</span>
            </button>
            <button
              type="button"
              onClick={() => handleSave(true)}
              className="clay-btn-primary inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold"
            >
              <Sparkles className="h-4 w-4" aria-hidden="true" />
              <span>{isEditing ? 'Save & Analyze' : 'Save & Analyze Idea'}</span>
            </button>
          </div>
        </div>
      </form>
    </motion.div>
  );
}
