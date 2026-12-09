import {
  BrainCircuit,
  Calendar,
  Check,
  CheckCircle2,
  ClipboardCheck,
  Copy,
  Edit3,
  MessageSquarePlus,
  MessageSquareText,
  Plus,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { motion } from 'motion/react';
import { useMemo, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { ActiveIdeaBanner } from '../components/common/ActiveIdeaBanner';
import { ConfirmModal } from '../components/common/ConfirmModal';
import { EmptyState } from '../components/common/EmptyState';
import { useValidator } from '../context/ValidatorContext';
import {
  generateInterviewQuestionsWithAI,
  generateUnbiasedInterviewQuestions,
} from '../services/analysisService';
import {
  INTERVIEW_THEMES,
  type InterviewQuestion,
  type InterviewSession,
  type InterviewStatus,
  type InterviewTheme,
} from '../types/validator';

export function InterviewsPage() {
  const {
    db,
    activeIdea,
    addQuestion,
    addQuestionsBatch,
    updateQuestion,
    deleteQuestion,
    addInterviewSession,
    updateInterviewSession,
    deleteInterviewSession,
    getAuthHeaders,
    notify,
  } = useValidator();

  // Script state
  const [newQuestion, setNewQuestion] = useState('');
  const [newTheme, setNewTheme] = useState<InterviewTheme>('Problem Understanding');
  const [editingQuestionId, setEditingQuestionId] = useState<string | null>(null);
  const [editingQuestionText, setEditingQuestionText] = useState('');
  const [editingQuestionTheme, setEditingQuestionTheme] =
    useState<InterviewTheme>('Problem Understanding');
  const [copiedScript, setCopiedScript] = useState(false);
  const [isGeneratingQuestions, setIsGeneratingQuestions] = useState(false);
  const [aiQuestionError, setAiQuestionError] = useState<string | null>(null);

  // Sessions state
  const [sessionTab, setSessionTab] = useState<InterviewStatus>('Planned');
  const [showSessionForm, setShowSessionForm] = useState(false);
  const [participantLabel, setParticipantLabel] = useState('');
  const [participantSegment, setParticipantSegment] = useState('');
  const [scheduledDate, setScheduledDate] = useState(() =>
    new Date().toISOString().slice(0, 10)
  );
  const [sessionNotes, setSessionNotes] = useState('');
  const [expandedSessionId, setExpandedSessionId] = useState<string | null>(null);
  const [deleteSessionTarget, setDeleteSessionTarget] =
    useState<InterviewSession | null>(null);

  const questions = useMemo(
    () =>
      activeIdea ? db.questions.filter((q) => q.ideaId === activeIdea.id) : [],
    [db.questions, activeIdea]
  );

  const sessions = useMemo(
    () =>
      activeIdea
        ? db.interviews.filter((s) => s.ideaId === activeIdea.id)
        : [],
    [db.interviews, activeIdea]
  );

  const plannedSessions = sessions.filter((s) => s.status === 'Planned');
  const completedSessions = sessions.filter((s) => s.status === 'Completed');
  const visibleSessions =
    sessionTab === 'Planned' ? plannedSessions : completedSessions;

  const handleGenerateOfflineTemplate = () => {
    if (!activeIdea) return;
    const generated = generateUnbiasedInterviewQuestions(activeIdea);
    const existingLower = new Set(questions.map((q) => q.question.trim().toLowerCase()));
    const fresh = generated.filter(
      (g) => !existingLower.has(g.question.trim().toLowerCase())
    );
    if (fresh.length === 0) {
      notify('All 10 template questions are already in this script.', 'info');
      return;
    }
    addQuestionsBatch(fresh);
    setAiQuestionError(null);
    notify(`Added ${fresh.length} unbiased template questions across 7 themes.`);
  };

  const handleGenerate10 = async () => {
    if (!activeIdea) return;
    setAiQuestionError(null);
    setIsGeneratingQuestions(true);
    try {
      const headers = await getAuthHeaders();
      const generated = await generateInterviewQuestionsWithAI(activeIdea, headers);
      const existingLower = new Set(questions.map((q) => q.question.trim().toLowerCase()));
      const fresh = generated.filter(
        (g) => !existingLower.has(g.question.trim().toLowerCase())
      );
      if (fresh.length === 0) {
        notify('All generated questions are already in this script.', 'info');
        return;
      }
      addQuestionsBatch(fresh);
      notify(`Added ${fresh.length} AI-tailored unbiased questions across 7 themes.`);
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : 'Unable to generate AI interview questions right now.';
      setAiQuestionError(msg);
      notify(msg, 'error');
    } finally {
      setIsGeneratingQuestions(false);
    }
  };

  const handleAddQuestion = (e: FormEvent) => {
    e.preventDefault();
    if (!activeIdea || !newQuestion.trim()) return;
    addQuestion({
      ideaId: activeIdea.id,
      question: newQuestion.trim(),
      theme: newTheme,
    });
    setNewQuestion('');
    notify('Interview question added.');
  };

  const startEditQuestion = (q: InterviewQuestion) => {
    setEditingQuestionId(q.id);
    setEditingQuestionText(q.question);
    setEditingQuestionTheme(q.theme);
  };

  const saveEditQuestion = (id: string) => {
    if (!editingQuestionText.trim()) return;
    updateQuestion(id, {
      question: editingQuestionText.trim(),
      theme: editingQuestionTheme,
    });
    setEditingQuestionId(null);
    notify('Question updated.');
  };

  const handleCopyScript = async () => {
    if (!activeIdea || questions.length === 0) return;
    const scriptText = [
      `Customer Discovery Script — ${activeIdea.name}`,
      'Rule: Probe past behaviour and real costs. Do not pitch the solution until the end.',
      '',
      ...questions.map((q, i) => `${i + 1}. [${q.theme}] ${q.question}`),
    ].join('\n');
    try {
      await navigator.clipboard.writeText(scriptText);
      setCopiedScript(true);
      notify('Interview script copied to clipboard.');
      window.setTimeout(() => setCopiedScript(false), 2000);
    } catch {
      notify('Unable to copy to clipboard.', 'error');
    }
  };

  const handleCreateSession = (e: FormEvent) => {
    e.preventDefault();
    if (!activeIdea || !participantLabel.trim()) return;
    addInterviewSession({
      ideaId: activeIdea.id,
      participantLabel: participantLabel.trim(),
      participantSegment:
        participantSegment.trim() || activeIdea.targetAudience,
      scheduledDate,
      status: 'Planned',
      notes: sessionNotes.trim(),
      responses: {},
    });
    setParticipantLabel('');
    setParticipantSegment('');
    setSessionNotes('');
    setShowSessionForm(false);
    setSessionTab('Planned');
    notify('Planned interview session added.');
  };

  const handleResponseChange = (
    session: InterviewSession,
    questionId: string,
    answer: string
  ) => {
    updateInterviewSession(session.id, {
      responses: {
        ...session.responses,
        [questionId]: answer,
      },
    });
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.2 }}
      className="space-y-8"
    >
      <ActiveIdeaBanner subtitle="Design non-leading interview scripts and record responses from real customer conversations." />

      {activeIdea && (
        <>
          {/* Section 1: Interview Script Builder */}
          <section className="clay-card p-6 space-y-5">
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
              <div className="space-y-1">
                <h2 className="font-display text-lg font-bold text-[#25243A]">
                  Unbiased Customer Interview Script
                </h2>
                <p className="text-xs text-[#77758D]">
                  Ask open-ended questions about past behaviour across 7 discovery themes. Avoid pitching or leading users toward &ldquo;yes&rdquo;.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2.5">
                <button
                  type="button"
                  disabled={isGeneratingQuestions}
                  onClick={handleGenerate10}
                  className="clay-btn-primary inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold whitespace-nowrap disabled:opacity-60"
                >
                  <Sparkles
                    className={`h-4 w-4 ${isGeneratingQuestions ? 'animate-pulse' : ''}`}
                    aria-hidden="true"
                  />
                  <span>
                    {isGeneratingQuestions
                      ? 'Generating Questions...'
                      : 'Generate 10 Unbiased Questions'}
                  </span>
                </button>
                {questions.length > 0 && (
                  <button
                    type="button"
                    onClick={handleCopyScript}
                    className="clay-btn-secondary inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold whitespace-nowrap"
                  >
                    {copiedScript ? (
                      <Check className="h-3.5 w-3.5 text-[#1F6B4E]" aria-hidden="true" />
                    ) : (
                      <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                    )}
                    <span>{copiedScript ? 'Copied' : 'Copy Script'}</span>
                  </button>
                )}
              </div>
            </div>

            {aiQuestionError && (
              <div className="rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-800 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <span>{aiQuestionError}</span>
                <button
                  type="button"
                  onClick={handleGenerateOfflineTemplate}
                  className="font-semibold underline whitespace-nowrap self-start sm:self-auto"
                >
                  Use Offline Template
                </button>
              </div>
            )}

            {/* Add Question Form */}
            <form
              onSubmit={handleAddQuestion}
              className="clay-panel p-4 grid grid-cols-1 md:grid-cols-12 gap-3 items-end"
            >
              <div className="md:col-span-7 space-y-1">
                <label
                  htmlFor="new-interview-question"
                  className="block text-xs font-semibold text-[#25243A]"
                >
                  Add Custom Open-Ended Question
                </label>
                <input
                  id="new-interview-question"
                  type="text"
                  value={newQuestion}
                  onChange={(e) => setNewQuestion(e.target.value)}
                  placeholder="e.g., Walk me through the last time this workflow broke down for you..."
                  className="clay-input w-full px-3.5 py-2 text-sm"
                />
              </div>
              <div className="md:col-span-3 space-y-1">
                <label
                  htmlFor="new-question-theme"
                  className="block text-xs font-semibold text-[#25243A]"
                >
                  Discovery Theme
                </label>
                <select
                  id="new-question-theme"
                  value={newTheme}
                  onChange={(e) => setNewTheme(e.target.value as InterviewTheme)}
                  className="clay-input w-full px-3 py-2 text-sm"
                >
                  {INTERVIEW_THEMES.map((t) => (
                    <option key={t} value={t}>
                      {t}
                    </option>
                  ))}
                </select>
              </div>
              <div className="md:col-span-2">
                <button
                  type="submit"
                  className="clay-btn-secondary w-full inline-flex items-center justify-center gap-1.5 px-3.5 py-2 text-sm font-semibold whitespace-nowrap"
                >
                  <Plus className="h-4 w-4 text-[#7865D9]" aria-hidden="true" />
                  <span>Add</span>
                </button>
              </div>
            </form>

            {questions.length === 0 ? (
              <EmptyState
                icon={MessageSquareText}
                title="No interview questions in this script yet"
                description="Click 'Generate 10 Unbiased Questions' for a complete 7-theme discovery guide, or add your own questions above."
                actionLabel="Generate 10 Questions"
                onAction={handleGenerate10}
              />
            ) : (
              <div className="space-y-2.5">
                {questions.map((q, idx) => (
                  <div
                    key={q.id}
                    className="clay-inset px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    {editingQuestionId === q.id ? (
                      <div className="flex-1 flex flex-col sm:flex-row gap-2.5">
                        <input
                          type="text"
                          value={editingQuestionText}
                          onChange={(e) => setEditingQuestionText(e.target.value)}
                          className="clay-input flex-1 px-3 py-1.5 text-sm"
                        />
                        <select
                          value={editingQuestionTheme}
                          onChange={(e) =>
                            setEditingQuestionTheme(e.target.value as InterviewTheme)
                          }
                          className="clay-input px-3 py-1.5 text-xs"
                        >
                          {INTERVIEW_THEMES.map((t) => (
                            <option key={t} value={t}>
                              {t}
                            </option>
                          ))}
                        </select>
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => saveEditQuestion(q.id)}
                            className="clay-btn-primary px-3 py-1.5 text-xs font-semibold"
                          >
                            Save
                          </button>
                          <button
                            type="button"
                            onClick={() => setEditingQuestionId(null)}
                            className="clay-btn-secondary px-3 py-1.5 text-xs font-semibold"
                          >
                            Cancel
                          </button>
                        </div>
                      </div>
                    ) : (
                      <>
                        <div className="space-y-1 flex-1 min-w-0">
                          <div className="flex flex-wrap items-center gap-2 text-xs">
                            <span className="font-mono font-bold text-[#7865D9]">
                              Q{idx + 1}
                            </span>
                            <span className="rounded-lg bg-white/80 px-2 py-0.5 font-semibold text-[#5D4BC4]">
                              {q.theme}
                            </span>
                          </div>
                          <p className="text-sm text-[#25243A] leading-relaxed">
                            {q.question}
                          </p>
                        </div>
                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            onClick={() => startEditQuestion(q)}
                            aria-label={`Edit question ${idx + 1}`}
                            className="rounded-xl p-2 text-[#77758D] hover:bg-white hover:text-[#25243A]"
                          >
                            <Edit3 className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              deleteQuestion(q.id);
                              notify('Question removed.');
                            }}
                            aria-label={`Delete question ${idx + 1}`}
                            className="rounded-xl p-2 text-[#77758D] hover:bg-rose-50 hover:text-rose-700"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </>
                    )}
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* Section 2: Planned vs Completed Interview Sessions */}
          <section className="clay-card p-6 space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="space-y-1">
                <h2 className="font-display text-lg font-bold text-[#25243A]">
                  Customer Interview Sessions
                </h2>
                <p className="text-xs text-[#77758D]">
                  Schedule interviews, record participant responses to your script, and log behavioural notes.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                <Link
                  to="/app/interview-insights"
                  className="clay-btn-secondary inline-flex items-center gap-2 px-3.5 py-2 text-xs font-semibold whitespace-nowrap shrink-0"
                >
                  <BrainCircuit className="h-4 w-4 text-[#7865D9]" aria-hidden="true" />
                  <span>AI Interview Insights</span>
                </Link>
                <button
                  type="button"
                  onClick={() => setShowSessionForm((p) => !p)}
                  className="clay-btn-primary inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold whitespace-nowrap shrink-0"
                >
                  <MessageSquarePlus className="h-4 w-4" aria-hidden="true" />
                  <span>{showSessionForm ? 'Hide Form' : 'Schedule Interview'}</span>
                </button>
              </div>
            </div>

            {showSessionForm && (
              <form
                onSubmit={handleCreateSession}
                className="clay-panel p-5 space-y-4"
              >
                <h3 className="font-display text-sm font-bold text-[#25243A]">
                  New Planned Interview
                </h3>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <div className="space-y-1">
                    <label className="block text-xs font-semibold text-[#25243A]">
                      Participant Label / Role *
                    </label>
                    <input
                      type="text"
                      required
                      value={participantLabel}
                      onChange={(e) => setParticipantLabel(e.target.value)}
                      placeholder="e.g., Dr. Elena R. (BioLab Lead)"
                      className="clay-input w-full px-3.5 py-2 text-sm"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="block text-xs font-semibold text-[#25243A]">
                      Customer Segment
                    </label>
                    <input
                      type="text"
                      value={participantSegment}
                      onChange={(e) => setParticipantSegment(e.target.value)}
                      placeholder={activeIdea.targetAudience}
                      className="clay-input w-full px-3.5 py-2 text-sm"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="block text-xs font-semibold text-[#25243A]">
                      Scheduled Date
                    </label>
                    <input
                      type="date"
                      value={scheduledDate}
                      onChange={(e) => setScheduledDate(e.target.value)}
                      className="clay-input w-full px-3.5 py-2 text-sm"
                    />
                  </div>
                </div>
                <div className="space-y-1">
                  <label className="block text-xs font-semibold text-[#25243A]">
                    Prep Notes / Goals
                  </label>
                  <textarea
                    rows={2}
                    value={sessionNotes}
                    onChange={(e) => setSessionNotes(e.target.value)}
                    placeholder="What specific past event or workaround do you want to probe?"
                    className="clay-input w-full px-3.5 py-2 text-sm resize-y"
                  />
                </div>
                <div className="flex justify-end gap-2.5">
                  <button
                    type="button"
                    onClick={() => setShowSessionForm(false)}
                    className="clay-btn-secondary px-4 py-2 text-xs font-semibold"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="clay-btn-primary px-4 py-2 text-xs font-semibold"
                  >
                    Save Planned Interview
                  </button>
                </div>
              </form>
            )}

            {/* Planned / Completed Tabs */}
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setSessionTab('Planned')}
                className={`px-4 py-2 rounded-xl text-xs font-semibold transition-all whitespace-nowrap ${
                  sessionTab === 'Planned'
                    ? 'clay-btn-primary'
                    : 'clay-btn-secondary text-[#77758D]'
                }`}
              >
                Planned Interviews ({plannedSessions.length})
              </button>
              <button
                type="button"
                onClick={() => setSessionTab('Completed')}
                className={`px-4 py-2 rounded-xl text-xs font-semibold transition-all whitespace-nowrap ${
                  sessionTab === 'Completed'
                    ? 'clay-btn-primary'
                    : 'clay-btn-secondary text-[#77758D]'
                }`}
              >
                Completed Interviews ({completedSessions.length})
              </button>
            </div>

            {visibleSessions.length === 0 ? (
              <EmptyState
                icon={ClipboardCheck}
                title={`No ${sessionTab.toLowerCase()} interviews yet`}
                description={
                  sessionTab === 'Planned'
                    ? 'Schedule your next customer discovery call to prepare notes and capture script responses.'
                    : 'Open a planned interview and click Mark Completed after recording real customer responses.'
                }
                actionLabel={
                  sessionTab === 'Planned' ? 'Schedule Interview' : undefined
                }
                onAction={
                  sessionTab === 'Planned'
                    ? () => setShowSessionForm(true)
                    : undefined
                }
              />
            ) : (
              <div className="space-y-4">
                {visibleSessions.map((session) => {
                  const isOpen = expandedSessionId === session.id;
                  const answeredCount = Object.values(session.responses).filter(
                    (r) => r.trim().length > 0
                  ).length;
                  return (
                    <article key={session.id} className="clay-panel p-5 space-y-4">
                      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
                        <div className="space-y-1 min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <h3 className="font-display text-base font-bold text-[#25243A]">
                              {session.participantLabel}
                            </h3>
                            <span
                              className={`rounded-lg px-2.5 py-0.5 text-xs font-semibold ${
                                session.status === 'Completed'
                                  ? 'bg-[#70B99A]/20 text-[#1F6B4E]'
                                  : 'bg-[#E9B96D]/25 text-[#7A5210]'
                              }`}
                            >
                              {session.status}
                            </span>
                          </div>
                          <div className="flex flex-wrap items-center gap-2 text-xs text-[#77758D]">
                            <span>{session.participantSegment}</span>
                            <span aria-hidden="true">·</span>
                            <span className="inline-flex items-center gap-1">
                              <Calendar className="h-3.5 w-3.5" aria-hidden="true" />
                              {session.scheduledDate}
                            </span>
                            <span aria-hidden="true">·</span>
                            <span>
                              {answeredCount}/{questions.length} responses logged
                            </span>
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center gap-2 shrink-0">
                          <button
                            type="button"
                            onClick={() =>
                              setExpandedSessionId(isOpen ? null : session.id)
                            }
                            className="clay-btn-secondary px-3 py-1.5 text-xs font-semibold whitespace-nowrap"
                          >
                            {isOpen ? 'Hide Notes & Script' : 'Record Responses'}
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              const nextStatus: InterviewStatus =
                                session.status === 'Planned' ? 'Completed' : 'Planned';
                              updateInterviewSession(session.id, {
                                status: nextStatus,
                              });
                              notify(
                                `Marked interview with ${session.participantLabel} as ${nextStatus}.`
                              );
                            }}
                            className="clay-btn-secondary inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold text-[#1F6B4E] whitespace-nowrap"
                          >
                            <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>
                              {session.status === 'Planned'
                                ? 'Mark Completed'
                                : 'Move to Planned'}
                            </span>
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeleteSessionTarget(session)}
                            aria-label={`Delete interview ${session.participantLabel}`}
                            className="rounded-xl p-2 text-[#77758D] hover:bg-rose-50 hover:text-rose-700"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      </div>

                      {!isOpen && session.notes && (
                        <p className="clay-inset px-4 py-3 text-xs text-[#25243A] leading-relaxed">
                          {session.notes}
                        </p>
                      )}

                      {isOpen && (
                        <div className="pt-2 border-t border-[#7865D9]/10 space-y-4">
                          <div className="space-y-1.5">
                            <label className="block text-xs font-semibold text-[#25243A]">
                              Key Behavioural Summary &amp; Interview Notes
                            </label>
                            <textarea
                              rows={3}
                              value={session.notes}
                              onChange={(e) =>
                                updateInterviewSession(session.id, {
                                  notes: e.target.value,
                                })
                              }
                              placeholder="Record direct quotes, concrete frequency, time/money cost, and emotional triggers..."
                              className="clay-input w-full px-3.5 py-2 text-sm resize-y"
                            />
                          </div>

                          {questions.length > 0 && (
                            <div className="space-y-3">
                              <h4 className="font-display text-xs font-bold text-[#25243A]">
                                Script Question Responses
                              </h4>
                              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                                {questions.map((q, idx) => (
                                  <div key={q.id} className="clay-card p-3.5 space-y-2">
                                    <p className="text-xs font-semibold text-[#25243A] leading-snug">
                                      <span className="font-mono text-[#7865D9] mr-1.5">
                                        Q{idx + 1}
                                      </span>
                                      {q.question}
                                    </p>
                                    <textarea
                                      rows={2}
                                      value={session.responses[q.id] ?? ''}
                                      onChange={(e) =>
                                        handleResponseChange(
                                          session,
                                          q.id,
                                          e.target.value
                                        )
                                      }
                                      placeholder="Type observed facts or participant quote..."
                                      className="clay-input w-full px-3 py-2 text-xs resize-y"
                                    />
                                  </div>
                                ))}
                              </div>
                            </div>
                          )}
                        </div>
                      )}
                    </article>
                  );
                })}
              </div>
            )}
          </section>
        </>
      )}

      <ConfirmModal
        open={Boolean(deleteSessionTarget)}
        title="Delete interview session?"
        description={
          deleteSessionTarget
            ? `Delete recorded notes and responses for "${deleteSessionTarget.participantLabel}"?`
            : ''
        }
        confirmLabel="Delete"
        onCancel={() => setDeleteSessionTarget(null)}
        onConfirm={() => {
          if (deleteSessionTarget) {
            deleteInterviewSession(deleteSessionTarget.id);
            notify(`Deleted interview session for "${deleteSessionTarget.participantLabel}".`);
            setDeleteSessionTarget(null);
          }
        }}
      />
    </motion.div>
  );
}
