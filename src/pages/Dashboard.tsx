import {
  ArrowRight,
  CheckSquare,
  Clock,
  LayoutGrid,
  Lightbulb,
  MessageSquareText,
  Plus,
  Sparkles,
} from 'lucide-react';
import { motion } from 'motion/react';
import { useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { ValidationCharts } from '../components/charts/ValidationCharts';
import { EmptyState } from '../components/common/EmptyState';
import { FounderMoodWidget } from '../components/memes/FounderMoodWidget';
import { useValidator } from '../context/ValidatorContext';
import { calculateValidationScore } from '../services/validationScoring';

function formatRelativeTime(iso: string): string {
  try {
    return new Date(iso).toLocaleDateString(undefined, {
      month: 'short',
      day: 'numeric',
    });
  } catch {
    return '';
  }
}

export function Dashboard() {
  const { db, setActiveIdeaId } = useValidator();
  const navigate = useNavigate();

  const completedInterviews = db.interviews.filter((i) => i.status === 'Completed').length;
  const supportedAssumptions = db.validations.filter(
    (v) => v.status === 'Supported by evidence'
  ).length;

  const stats = [
    {
      label: 'Total Ideas Created',
      value: db.ideas.length,
      detail: db.ideas.length === 1 ? '1 active concept' : `${db.ideas.length} startup concepts`,
      icon: Lightbulb,
      tint: 'bg-[#A69AEF]/25 text-[#5D4BC4]',
      to: '/app/ideas',
    },
    {
      label: 'Analyses Completed',
      value: db.analyses.length,
      detail: 'Structured hypothesis reviews',
      icon: Sparkles,
      tint: 'bg-[#B9D9F5]/55 text-[#2C5B88]',
      to: '/app/analysis',
    },
    {
      label: 'Interviews Planned',
      value: db.interviews.length,
      detail: `${completedInterviews} completed · ${db.questions.length} script questions`,
      icon: MessageSquareText,
      tint: 'bg-[#70B99A]/20 text-[#1F6B4E]',
      to: '/app/interviews',
    },
    {
      label: 'Assumptions Documented',
      value: db.validations.length,
      detail: `${supportedAssumptions} supported by evidence`,
      icon: CheckSquare,
      tint: 'bg-[#E9B96D]/25 text-[#7A5210]',
      to: '/app/validation',
    },
  ];

  const recentIdeas = [...db.ideas]
    .sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime())
    .slice(0, 4);

  const ideaScores = useMemo(() => {
    const map = new Map<string, ReturnType<typeof calculateValidationScore>>();
    for (const idea of recentIdeas) {
      map.set(
        idea.id,
        calculateValidationScore({
          idea,
          canvas: db.canvases[idea.id] ?? null,
          competitors: db.competitors.filter((c) => c.ideaId === idea.id),
          questions: db.questions.filter((q) => q.ideaId === idea.id),
          interviews: db.interviews.filter((i) => i.ideaId === idea.id),
          validations: db.validations.filter((v) => v.ideaId === idea.id),
          interviewInsights:
            (db.interviewInsights ?? []).find(
              (r) => r.ideaId === idea.id || r.ideaId === 'all'
            ) ?? null,
        })
      );
    }
    return map;
  }, [recentIdeas, db]);

  const computeIdeaProgress = (ideaId: string) => {
    const hasAnalysis = db.analyses.some((a) => a.ideaId === ideaId);
    const hasCanvas = Boolean(db.canvases[ideaId]);
    const hasInterviews = db.interviews.some((i) => i.ideaId === ideaId);
    const hasTestedEvidence = db.validations.some(
      (v) =>
        v.ideaId === ideaId &&
        (v.status === 'Supported by evidence' || v.status === 'Challenged by evidence')
    );
    const done = [hasCanvas, hasAnalysis, hasInterviews, hasTestedEvidence].filter(Boolean).length;
    return { done, pct: Math.round((done / 4) * 100) };
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.2 }}
      className="space-y-8"
    >
      {/* Welcome Banner + Quick Actions */}
      <section className="clay-card p-6 sm:p-8 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
        <div className="space-y-2 max-w-2xl">
          <p className="text-xs font-semibold text-[#7865D9]">
            From Startup Idea to Evidence-Based Validation
          </p>
          <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#25243A] text-balance">
            Validation Command Center
          </h2>
          <p className="text-sm text-[#77758D] leading-relaxed">
            Every metric below reflects actual records in your workspace. Move ideas from initial
            hypotheses to customer interviews and real-world evidence.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={() => navigate('/app/new-idea')}
            className="clay-btn-primary inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold whitespace-nowrap"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            <span>New Startup Idea</span>
          </button>
          <button
            type="button"
            onClick={() => navigate('/app/analysis')}
            className="clay-btn-secondary inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold whitespace-nowrap"
          >
            <Sparkles className="h-4 w-4 text-[#7865D9]" aria-hidden="true" />
            <span>Run Analysis</span>
          </button>
          <button
            type="button"
            onClick={() => navigate('/app/canvas')}
            className="clay-btn-secondary inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold whitespace-nowrap"
          >
            <LayoutGrid className="h-4 w-4 text-[#7865D9]" aria-hidden="true" />
            <span>Problem Canvas</span>
          </button>
        </div>
      </section>

      {/* Calculated Metric Cards */}
      <section className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-5">
        {stats.map((stat) => {
          const Icon = stat.icon;
          return (
            <button
              key={stat.label}
              type="button"
              onClick={() => navigate(stat.to)}
              className="clay-card clay-card-hover p-5 text-left flex flex-col justify-between gap-4"
            >
              <div className="flex items-center justify-between gap-3">
                <span className="text-sm font-semibold text-[#77758D]">{stat.label}</span>
                <span
                  className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl ${stat.tint}`}
                >
                  <Icon className="h-5 w-5" aria-hidden="true" />
                </span>
              </div>
              <div className="space-y-1">
                <div className="font-mono text-3xl font-bold text-[#25243A] tabular-nums">
                  {stat.value}
                </div>
                <p className="text-xs text-[#77758D]">{stat.detail}</p>
              </div>
            </button>
          );
        })}
      </section>

      {db.ideas.length === 0 ? (
        <EmptyState
          icon={Lightbulb}
          title="Welcome! Create your first startup idea"
          description="Your validation metrics, canvases, interview scripts, and reports will populate automatically as you capture an idea and run customer discovery."
          actionLabel="Create Your First Idea"
          onAction={() => navigate('/app/new-idea')}
        />
      ) : (
        <>
          {/* Analytics Charts */}
          <ValidationCharts db={db} />

          {/* Recent Ideas + Recent Activities */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            <section className="lg:col-span-7 clay-card p-6 space-y-5">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <h3 className="font-display text-base font-bold text-[#25243A]">
                    Recent Startup Ideas &amp; Validation Progress
                  </h3>
                  <p className="text-xs text-[#77758D]">
                    Progress tracks Canvas, Analysis, Interviews, and Evidence-Tested Assumptions
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => navigate('/app/ideas')}
                  className="text-xs font-semibold text-[#7865D9] hover:underline whitespace-nowrap"
                >
                  View all
                </button>
              </div>

              <div className="space-y-3">
                {recentIdeas.map((idea) => {
                  const progress = computeIdeaProgress(idea.id);
                  const scoreInfo = ideaScores.get(idea.id);
                  return (
                    <div
                      key={idea.id}
                      className="clay-panel p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                    >
                      <div className="space-y-2 flex-1 min-w-0">
                        <div className="flex items-center justify-between gap-2">
                          <h4 className="font-display text-sm font-bold text-[#25243A] truncate">
                            {idea.name}
                          </h4>
                          <span className="font-mono text-xs font-semibold text-[#7865D9] tabular-nums shrink-0">
                            {scoreInfo ? `${scoreInfo.totalScore}/100` : `${progress.done}/4 milestones`}
                          </span>
                        </div>
                        <div className="clay-inset h-2 w-full overflow-hidden">
                          <div
                            className="h-full rounded-full bg-gradient-to-r from-[#7865D9] to-[#70B99A] transition-all duration-300"
                            style={{ width: `${scoreInfo ? scoreInfo.totalScore : progress.pct}%` }}
                          />
                        </div>
                        <div className="flex flex-wrap items-center gap-2 text-xs text-[#77758D]">
                          <span>{scoreInfo ? scoreInfo.status : `${progress.done}/4 milestones`}</span>
                          <span aria-hidden="true">·</span>
                          <span>{progress.done}/4 milestones</span>
                          <span aria-hidden="true">·</span>
                          <span>Updated {formatRelativeTime(idea.updatedAt)}</span>
                        </div>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => {
                            setActiveIdeaId(idea.id);
                            navigate('/app/canvas');
                          }}
                          className="clay-btn-secondary inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold"
                        >
                          <span>Open</span>
                          <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>

            {/* Recent Activities */}
            <section className="lg:col-span-5 clay-card p-6 space-y-5">
              <div>
                <h3 className="font-display text-base font-bold text-[#25243A]">
                  Recent Activities
                </h3>
                <p className="text-xs text-[#77758D]">
                  Live audit trail of actions across your workspace
                </p>
              </div>

              {db.activities.length === 0 ? (
                <div className="clay-inset p-6 text-center text-xs text-[#77758D]">
                  No activities recorded yet. Start by editing a canvas or logging an interview.
                </div>
              ) : (
                <ul className="space-y-3">
                  {db.activities.slice(0, 6).map((act) => (
                    <li
                      key={act.id}
                      className="clay-inset px-4 py-3 flex items-start gap-3 text-xs"
                    >
                      <Clock className="h-3.5 w-3.5 text-[#7865D9] shrink-0 mt-0.5" aria-hidden="true" />
                      <div className="space-y-0.5 min-w-0">
                        <p className="font-medium text-[#25243A] leading-snug">{act.action}</p>
                        <div className="flex flex-wrap items-center gap-1.5 text-[#77758D]">
                          <span>{act.module}</span>
                          {act.ideaName && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span className="truncate max-w-[160px]">{act.ideaName}</span>
                            </>
                          )}
                          <span aria-hidden="true">·</span>
                          <span>{formatRelativeTime(act.timestamp)}</span>
                        </div>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </div>
        </>
      )}

      {/* Founder Mood Widget */}
      <FounderMoodWidget />
    </motion.div>
  );
}
