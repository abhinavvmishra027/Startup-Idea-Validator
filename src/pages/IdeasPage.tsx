import {
  Edit3,
  LayoutGrid,
  Lightbulb,
  Plus,
  Search,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { motion } from 'motion/react';
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ConfirmModal } from '../components/common/ConfirmModal';
import { EmptyState } from '../components/common/EmptyState';
import { useValidator } from '../context/ValidatorContext';
import { INDUSTRIES } from '../types/validator';

export function IdeasPage() {
  const { db, activeIdea, setActiveIdeaId, deleteIdea, notify } = useValidator();
  const navigate = useNavigate();

  const [query, setQuery] = useState('');
  const [industryFilter, setIndustryFilter] = useState('All');
  const [deleteTarget, setDeleteTarget] = useState<{ id: string; name: string } | null>(null);

  const filtered = db.ideas.filter((idea) => {
    const matchesIndustry = industryFilter === 'All' || idea.industry === industryFilter;
    const q = query.trim().toLowerCase();
    const matchesQuery =
      !q ||
      idea.name.toLowerCase().includes(q) ||
      idea.problemDescription.toLowerCase().includes(q) ||
      idea.targetAudience.toLowerCase().includes(q);
    return matchesIndustry && matchesQuery;
  });

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.2 }}
      className="space-y-6"
    >
      <div className="clay-card p-6 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="space-y-1">
          <h2 className="font-display text-xl font-bold text-[#25243A]">My Startup Ideas</h2>
          <p className="text-sm text-[#77758D]">
            Select an idea to inspect its canvas, competitors, interview scripts, and evidence.
          </p>
        </div>

        <button
          type="button"
          onClick={() => navigate('/app/new-idea')}
          className="clay-btn-primary inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold whitespace-nowrap shrink-0"
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
          <span>Create New Idea</span>
        </button>
      </div>

      {db.ideas.length > 0 && (
        <div className="flex flex-col sm:flex-row gap-3">
          <div className="relative flex-1">
            <Search
              className="h-4 w-4 text-[#77758D] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Filter by name, problem, or audience..."
              className="clay-input w-full pl-9 pr-4 py-2.5 text-sm"
            />
          </div>

          <select
            value={industryFilter}
            onChange={(e) => setIndustryFilter(e.target.value)}
            aria-label="Filter by industry"
            className="clay-input sm:w-64 px-3.5 py-2.5 text-sm"
          >
            <option value="All">All Industries</option>
            {INDUSTRIES.map((ind) => (
              <option key={ind} value={ind}>
                {ind}
              </option>
            ))}
          </select>
        </div>
      )}

      {db.ideas.length === 0 ? (
        <EmptyState
          icon={Lightbulb}
          title="No startup ideas saved yet"
          description="Use the structured Startup Idea Input form to capture your problem statement, target audience, and alternatives."
          actionLabel="Create Startup Idea"
          onAction={() => navigate('/app/new-idea')}
        />
      ) : filtered.length === 0 ? (
        <EmptyState
          icon={Search}
          title="No matching ideas found"
          description="Try clearing your search term or switching the industry filter."
          actionLabel="Reset Filters"
          onAction={() => {
            setQuery('');
            setIndustryFilter('All');
          }}
        />
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          {filtered.map((idea) => {
            const isActive = idea.id === activeIdea?.id;
            const analysisCount = db.analyses.filter((a) => a.ideaId === idea.id).length;
            const competitorCount = db.competitors.filter((c) => c.ideaId === idea.id).length;
            const interviewCount = db.interviews.filter((i) => i.ideaId === idea.id).length;
            const assumptionCount = db.validations.filter((v) => v.ideaId === idea.id).length;

            return (
              <article
                key={idea.id}
                className={`clay-card clay-card-hover p-6 flex flex-col justify-between gap-5 ${
                  isActive ? 'ring-2 ring-[#7865D9]' : ''
                }`}
              >
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-3">
                    <div className="space-y-1 min-w-0">
                      <div className="flex flex-wrap items-center gap-2 text-xs text-[#77758D]">
                        <span className="font-semibold text-[#7865D9]">{idea.industry}</span>
                        {idea.geographicMarket && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span>{idea.geographicMarket}</span>
                          </>
                        )}
                        {isActive && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="font-semibold text-[#1F6B4E]">Active</span>
                          </>
                        )}
                      </div>
                      <h3 className="font-display text-lg font-bold text-[#25243A]">
                        {idea.name}
                      </h3>
                    </div>
                  </div>

                  <p className="text-sm text-[#77758D] line-clamp-3 leading-relaxed">
                    {idea.problemDescription}
                  </p>

                  <div className="clay-inset px-4 py-2.5 flex flex-wrap items-center gap-3 text-xs text-[#25243A] tabular-nums">
                    <span>{analysisCount} analyses</span>
                    <span className="text-[#A69AEF]" aria-hidden="true">
                      ·
                    </span>
                    <span>{competitorCount} competitors</span>
                    <span className="text-[#A69AEF]" aria-hidden="true">
                      ·
                    </span>
                    <span>{interviewCount} interviews</span>
                    <span className="text-[#A69AEF]" aria-hidden="true">
                      ·
                    </span>
                    <span>{assumptionCount} assumptions</span>
                  </div>
                </div>

                <div className="pt-3 border-t border-[#EBEAF5] flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setActiveIdeaId(idea.id);
                        navigate('/app/analysis');
                      }}
                      className="clay-btn-primary inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold"
                    >
                      <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Analyze</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setActiveIdeaId(idea.id);
                        navigate('/app/canvas');
                      }}
                      className="clay-btn-secondary inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold"
                    >
                      <LayoutGrid className="h-3.5 w-3.5 text-[#7865D9]" aria-hidden="true" />
                      <span>Canvas</span>
                    </button>
                  </div>

                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => navigate(`/app/ideas/${idea.id}/edit`)}
                      className="rounded-xl px-3 py-1.5 text-xs font-semibold text-[#25243A] hover:bg-[#EBEAF5] inline-flex items-center gap-1 transition-colors"
                    >
                      <Edit3 className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Edit</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setDeleteTarget({ id: idea.id, name: idea.name })}
                      className="rounded-xl px-3 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-50 inline-flex items-center gap-1 transition-colors"
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Delete</span>
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      <ConfirmModal
        open={Boolean(deleteTarget)}
        title="Delete startup idea?"
        description={`Deleting "${deleteTarget?.name}" will also remove its linked analyses, problem canvas, competitors, interview records, and validation tracker items.`}
        confirmLabel="Delete Idea"
        onConfirm={() => {
          if (deleteTarget) {
            deleteIdea(deleteTarget.id);
            notify(`Deleted "${deleteTarget.name}" and linked records.`, 'info');
            setDeleteTarget(null);
          }
        }}
        onCancel={() => setDeleteTarget(null)}
      />
    </motion.div>
  );
}
