import { Lightbulb, Plus } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useValidator } from '../../context/ValidatorContext';

interface ActiveIdeaBannerProps {
  subtitle?: string;
}

export function ActiveIdeaBanner({ subtitle }: ActiveIdeaBannerProps) {
  const { db, activeIdea, setActiveIdeaId } = useValidator();
  const navigate = useNavigate();

  if (db.ideas.length === 0) {
    return (
      <div className="clay-card p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1">
          <h2 className="font-display text-base font-semibold text-[#25243A]">
            No startup ideas created yet
          </h2>
          <p className="text-sm text-[#77758D]">
            Create a startup idea first so analyses, canvases, competitors, interviews, and evidence link together automatically.
          </p>
        </div>
        <button
          type="button"
          onClick={() => navigate('/app/new-idea')}
          className="clay-btn-primary inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium whitespace-nowrap shrink-0"
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
          <span>Create Startup Idea</span>
        </button>
      </div>
    );
  }

  return (
    <div className="clay-panel px-5 py-4 flex flex-col md:flex-row md:items-center justify-between gap-4">
      <div className="flex items-center gap-3 min-w-0">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-[#7865D9]/15 text-[#7865D9]">
          <Lightbulb className="h-5 w-5" aria-hidden="true" />
        </span>
        <div className="min-w-0">
          <label
            htmlFor="global-active-idea-select"
            className="block text-xs font-semibold text-[#25243A]"
          >
            Active Startup Idea
          </label>
          <p className="text-xs text-[#77758D] truncate">
            {subtitle ?? 'All records and edits on this page stay linked to the selected idea.'}
          </p>
        </div>
      </div>

      <div className="w-full md:w-80 shrink-0">
        <select
          id="global-active-idea-select"
          value={activeIdea?.id ?? ''}
          onChange={(e) => setActiveIdeaId(e.target.value)}
          className="clay-input w-full px-3.5 py-2.5 text-sm font-medium"
        >
          {db.ideas.map((idea) => (
            <option key={idea.id} value={idea.id}>
              {idea.name} ({idea.industry})
            </option>
          ))}
        </select>
      </div>
    </div>
  );
}
