import {
  CheckCircle2,
  Download,
  FileJson,
  Plus,
  RotateCcw,
  Save,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { motion } from 'motion/react';
import { useEffect, useRef, useState } from 'react';
import { ActiveIdeaBanner } from '../components/common/ActiveIdeaBanner';
import { useValidator } from '../context/ValidatorContext';
import { generateProblemCanvasWithAI } from '../services/analysisService';
import { buildCanvasMarkdown, downloadTextFile } from '../services/reportService';
import type { ProblemCanvas } from '../types/validator';

type ListFieldKey =
  | 'keyAssumptions'
  | 'expectedOutcomes'
  | 'evidenceCollected'
  | 'unansweredQuestions';

type TextFieldKey =
  | 'customerSegment'
  | 'problemStatement'
  | 'existingAlternatives'
  | 'proposedSolution';

export function CanvasPage() {
  const {
    db,
    activeIdea,
    getCanvasForIdea,
    updateCanvas,
    restoreCanvasBackup,
    getAuthHeaders,
    notify,
  } = useValidator();

  const [draft, setDraft] = useState<ProblemCanvas | null>(null);
  const [newItems, setNewItems] = useState<Record<ListFieldKey, string>>({
    keyAssumptions: '',
    expectedOutcomes: '',
    evidenceCollected: '',
    unansweredQuestions: '',
  });
  const [lastSavedAt, setLastSavedAt] = useState<string | null>(null);
  const [isGeneratingAi, setIsGeneratingAi] = useState(false);
  const loadedIdeaIdRef = useRef<string | null>(null);
  const isDirtyRef = useRef(false);

  useEffect(() => {
    if (!activeIdea) {
      setDraft(null);
      loadedIdeaIdRef.current = null;
      return;
    }
    const canvas = getCanvasForIdea(activeIdea);
    setDraft(canvas);
    loadedIdeaIdRef.current = activeIdea.id;
    isDirtyRef.current = false;
    setLastSavedAt(canvas.updatedAt);
  }, [activeIdea?.id]);

  // Debounced autosave without overwriting backup snapshot
  useEffect(() => {
    if (!activeIdea || !draft || loadedIdeaIdRef.current !== activeIdea.id || !isDirtyRef.current) {
      return;
    }
    const timer = window.setTimeout(() => {
      updateCanvas(activeIdea.id, draft, false);
      setLastSavedAt(new Date().toISOString());
      isDirtyRef.current = false;
    }, 650);

    return () => window.clearTimeout(timer);
  }, [draft, activeIdea?.id, updateCanvas]);

  const handleTextChange = (field: TextFieldKey, value: string) => {
    if (!draft) return;
    isDirtyRef.current = true;
    setDraft({ ...draft, [field]: value });
  };

  const handleAddListItem = (field: ListFieldKey) => {
    if (!draft) return;
    const text = newItems[field].trim();
    if (!text) return;
    isDirtyRef.current = true;
    setDraft({ ...draft, [field]: [...draft[field], text] });
    setNewItems((prev) => ({ ...prev, [field]: '' }));
  };

  const handleUpdateListItem = (field: ListFieldKey, idx: number, value: string) => {
    if (!draft) return;
    isDirtyRef.current = true;
    const next = draft[field].map((item, i) => (i === idx ? value : item));
    setDraft({ ...draft, [field]: next });
  };

  const handleRemoveListItem = (field: ListFieldKey, idx: number) => {
    if (!draft) return;
    isDirtyRef.current = true;
    setDraft({
      ...draft,
      [field]: draft[field].filter((_, i) => i !== idx),
    });
  };

  const handleSaveSnapshot = () => {
    if (!activeIdea || !draft) return;
    updateCanvas(activeIdea.id, draft, true);
    isDirtyRef.current = false;
    setLastSavedAt(new Date().toISOString());
    notify('Canvas snapshot saved. Previous version backed up for restore.');
  };

  const handleRestore = () => {
    if (!activeIdea) return;
    const ok = restoreCanvasBackup(activeIdea.id);
    if (ok) {
      const restored = db.canvasBackups[activeIdea.id];
      if (restored) {
        setDraft(restored);
        isDirtyRef.current = false;
        setLastSavedAt(new Date().toISOString());
      }
      notify('Restored previous canvas snapshot.');
    } else {
      notify('No previous snapshot available yet. Click Save Snapshot first.', 'info');
    }
  };

  const handleExportMd = () => {
    if (!activeIdea || !draft) return;
    const md = buildCanvasMarkdown(activeIdea, draft);
    const slug = activeIdea.name.toLowerCase().replace(/[^a-z0-9]+/g, '-');
    downloadTextFile(`${slug}-problem-canvas.md`, md, 'text/markdown');
    notify('Problem Canvas exported as Markdown.');
  };

  const handleExportJson = () => {
    if (!activeIdea || !draft) return;
    const slug = activeIdea.name.toLowerCase().replace(/[^a-z0-9]+/g, '-');
    downloadTextFile(
      `${slug}-problem-canvas.json`,
      JSON.stringify(draft, null, 2),
      'application/json'
    );
    notify('Problem Canvas exported as JSON.');
  };

  const handleGenerateCanvasAi = async () => {
    if (!activeIdea || !draft) return;
    setIsGeneratingAi(true);
    try {
      const headers = await getAuthHeaders();
      const generated = await generateProblemCanvasWithAI(activeIdea, headers);
      const nextCanvas: ProblemCanvas = {
        ...draft,
        customerSegment: generated.customerSegment || draft.customerSegment,
        problemStatement: generated.problemStatement || draft.problemStatement,
        existingAlternatives: generated.existingAlternatives || draft.existingAlternatives,
        proposedSolution: generated.proposedSolution || draft.proposedSolution,
        keyAssumptions:
          generated.keyAssumptions?.length > 0 ? generated.keyAssumptions : draft.keyAssumptions,
        expectedOutcomes:
          generated.expectedOutcomes?.length > 0
            ? generated.expectedOutcomes
            : draft.expectedOutcomes,
        unansweredQuestions:
          generated.unansweredQuestions?.length > 0
            ? generated.unansweredQuestions
            : draft.unansweredQuestions,
        // Preserve user-collected evidence intact
        evidenceCollected: draft.evidenceCollected,
        updatedAt: new Date().toISOString(),
      };
      setDraft(nextCanvas);
      isDirtyRef.current = false;
      updateCanvas(activeIdea.id, nextCanvas, true);
      setLastSavedAt(nextCanvas.updatedAt);
      notify(
        generated.mentorNotes
          ? `Canvas generated (previous version backed up). Tip: ${generated.mentorNotes}`
          : 'AI Problem Canvas generated and previous version backed up.'
      );
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : 'Unable to generate Problem Canvas right now.';
      notify(msg, 'error');
    } finally {
      setIsGeneratingAi(false);
    }
  };

  const hasBackup = Boolean(activeIdea && db.canvasBackups[activeIdea.id]);

  const textCards: Array<{
    key: TextFieldKey;
    title: string;
    provenance: string;
    placeholder: string;
  }> = [
    {
      key: 'customerSegment',
      title: '1. Customer Segment',
      provenance: 'Founder Input',
      placeholder: 'Define the exact early-adopter segment you are testing...',
    },
    {
      key: 'problemStatement',
      title: '2. Problem Statement',
      provenance: 'Founder Input',
      placeholder: 'Describe the specific workflow breakdown, trigger, and friction...',
    },
    {
      key: 'existingAlternatives',
      title: '3. Existing Alternatives',
      provenance: 'Observed / Hypothesis',
      placeholder: 'How do target users solve or cope with this problem today?',
    },
    {
      key: 'proposedSolution',
      title: '4. Proposed Solution',
      provenance: 'Solution Hypothesis',
      placeholder: 'Your proposed intervention or MVP concept...',
    },
  ];

  const listCards: Array<{
    key: ListFieldKey;
    title: string;
    provenance: string;
    placeholder: string;
  }> = [
    {
      key: 'keyAssumptions',
      title: '5. Key Assumptions',
      provenance: 'Hypotheses to Test',
      placeholder: 'Add a critical assumption that must be true...',
    },
    {
      key: 'expectedOutcomes',
      title: '6. Expected Outcomes',
      provenance: 'Target Signals',
      placeholder: 'Add a measurable outcome or behaviour change...',
    },
    {
      key: 'evidenceCollected',
      title: '7. Evidence Collected',
      provenance: 'User-Collected Evidence',
      placeholder: 'Log direct quotes, counts, or pilot facts observed...',
    },
    {
      key: 'unansweredQuestions',
      title: '8. Unanswered Questions',
      provenance: 'Discovery Gaps',
      placeholder: 'Add an open question for upcoming interviews...',
    },
  ];

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.2 }}
      className="space-y-6"
    >
      <ActiveIdeaBanner subtitle="Edit all 8 Problem Validation Canvas blocks. Changes autosave locally." />

      {activeIdea && draft && (
        <>
          {/* Action Toolbar */}
          <section className="clay-card px-6 py-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <div className="flex items-center gap-2.5 text-xs text-[#77758D]">
              <CheckCircle2 className="h-4 w-4 text-[#1F6B4E] shrink-0" aria-hidden="true" />
              <span>
                Autosave enabled
                {lastSavedAt
                  ? ` · Last updated ${new Date(lastSavedAt).toLocaleTimeString([], {
                      hour: '2-digit',
                      minute: '2-digit',
                    })}`
                  : ''}
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                disabled={isGeneratingAi}
                onClick={handleGenerateCanvasAi}
                className="clay-btn-secondary inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold whitespace-nowrap disabled:opacity-60"
              >
                <Sparkles
                  className={`h-3.5 w-3.5 text-[#7865D9] ${isGeneratingAi ? 'animate-pulse' : ''}`}
                  aria-hidden="true"
                />
                <span>{isGeneratingAi ? 'Generating...' : 'Generate with AI'}</span>
              </button>
              <button
                type="button"
                onClick={handleSaveSnapshot}
                className="clay-btn-primary inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold whitespace-nowrap"
              >
                <Save className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Save Snapshot</span>
              </button>
              <button
                type="button"
                disabled={!hasBackup}
                onClick={handleRestore}
                className="clay-btn-secondary inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold whitespace-nowrap disabled:opacity-50"
              >
                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Restore Previous</span>
              </button>
              <button
                type="button"
                onClick={handleExportMd}
                className="clay-btn-secondary inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold whitespace-nowrap"
              >
                <Download className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Export MD</span>
              </button>
              <button
                type="button"
                onClick={handleExportJson}
                className="clay-btn-secondary inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold whitespace-nowrap"
              >
                <FileJson className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Export JSON</span>
              </button>
            </div>
          </section>

          {/* 4 Text Cards */}
          <section className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {textCards.map((card) => (
              <div key={card.key} className="clay-card p-5 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <label
                    htmlFor={`canvas-${card.key}`}
                    className="font-display text-sm font-bold text-[#25243A]"
                  >
                    {card.title}
                  </label>
                  <span className="text-[11px] font-semibold text-[#7865D9]">
                    {card.provenance}
                  </span>
                </div>
                <textarea
                  id={`canvas-${card.key}`}
                  rows={4}
                  value={draft[card.key]}
                  onChange={(e) => handleTextChange(card.key, e.target.value)}
                  placeholder={card.placeholder}
                  className="clay-input w-full px-3.5 py-2.5 text-sm leading-relaxed resize-y"
                />
              </div>
            ))}
          </section>

          {/* 4 List Cards */}
          <section className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {listCards.map((card) => (
              <div key={card.key} className="clay-card p-5 space-y-4 flex flex-col justify-between">
                <div className="space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="font-display text-sm font-bold text-[#25243A]">
                      {card.title}
                    </h3>
                    <span className="text-[11px] font-semibold text-[#77758D]">
                      {card.provenance}
                    </span>
                  </div>

                  {draft[card.key].length === 0 ? (
                    <div className="clay-inset px-4 py-4 text-xs text-[#77758D]">
                      No items recorded yet. Add your first item below.
                    </div>
                  ) : (
                    <ul className="space-y-2">
                      {draft[card.key].map((item, idx) => (
                        <li key={idx} className="flex items-start gap-2">
                          <input
                            type="text"
                            value={item}
                            onChange={(e) =>
                              handleUpdateListItem(card.key, idx, e.target.value)
                            }
                            aria-label={`${card.title} item ${idx + 1}`}
                            className="clay-input flex-1 px-3 py-2 text-xs text-[#25243A]"
                          />
                          <button
                            type="button"
                            onClick={() => handleRemoveListItem(card.key, idx)}
                            aria-label={`Remove item ${idx + 1}`}
                            className="rounded-xl p-2 text-[#77758D] hover:bg-rose-50 hover:text-rose-700 transition-colors shrink-0"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>

                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    handleAddListItem(card.key);
                  }}
                  className="flex items-center gap-2 pt-1"
                >
                  <input
                    type="text"
                    value={newItems[card.key]}
                    onChange={(e) =>
                      setNewItems((prev) => ({ ...prev, [card.key]: e.target.value }))
                    }
                    placeholder={card.placeholder}
                    className="clay-input flex-1 px-3.5 py-2 text-xs"
                  />
                  <button
                    type="submit"
                    className="clay-btn-secondary inline-flex items-center gap-1 px-3 py-2 text-xs font-semibold whitespace-nowrap shrink-0"
                  >
                    <Plus className="h-3.5 w-3.5 text-[#7865D9]" aria-hidden="true" />
                    <span>Add</span>
                  </button>
                </form>
              </div>
            ))}
          </section>
        </>
      )}
    </motion.div>
  );
}
