import { ArrowRight, Heart, Share2 } from 'lucide-react';
import type { StartupMeme } from '../../data/memesData';
import { MemeVisual } from './MemeVisual';

interface MemeCardProps {
  meme: StartupMeme;
  liked: boolean;
  onToggleLike: (id: string) => void;
  onShare: (meme: StartupMeme) => void;
  onNext?: () => void;
  nextLabel?: string;
  featuredBadge?: string;
}

export function MemeCard({
  meme,
  liked,
  onToggleLike,
  onShare,
  onNext,
  nextLabel = 'Next meme',
  featuredBadge,
}: MemeCardProps) {
  const displayCount = meme.baseLikes + (liked ? 1 : 0);

  return (
    <article className="clay-card clay-card-hover p-5 flex flex-col justify-between gap-4">
      <div className="space-y-3.5">
        <div className="flex items-center justify-between gap-2">
          <span className="rounded-lg bg-[#A69AEF]/20 px-2.5 py-0.5 text-xs font-semibold text-[#5D4BC4]">
            {meme.category}
          </span>
          {featuredBadge && (
            <span className="rounded-lg bg-[#E9B96D]/25 px-2.5 py-0.5 text-xs font-semibold text-[#7A5210]">
              {featuredBadge}
            </span>
          )}
        </div>

        <MemeVisual
          scene={meme.scene}
          topLabel={meme.topLabel}
          bottomLabel={meme.bottomLabel}
        />

        <div className="space-y-1.5">
          <h3 className="font-display text-base font-bold text-[#25243A]">
            {meme.title}
          </h3>
          <p className="text-sm text-[#77758D] leading-relaxed">{meme.caption}</p>
        </div>
      </div>

      <div className="pt-3 border-t border-[#EBEAF5] flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => onToggleLike(meme.id)}
            aria-pressed={liked}
            aria-label={liked ? `Unlike ${meme.title}` : `Like ${meme.title}`}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold transition-all whitespace-nowrap ${
              liked
                ? 'bg-rose-500/15 text-rose-600 dark:text-rose-300 border border-rose-400/30'
                : 'clay-btn-secondary text-[#77758D]'
            }`}
          >
            <Heart
              className={`h-3.5 w-3.5 ${liked ? 'fill-current' : ''}`}
              aria-hidden="true"
            />
            <span className="font-mono tabular-nums">{displayCount}</span>
          </button>

          <button
            type="button"
            onClick={() => onShare(meme)}
            aria-label={`Share ${meme.title}`}
            className="clay-btn-secondary inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold whitespace-nowrap"
          >
            <Share2 className="h-3.5 w-3.5 text-[#7865D9]" aria-hidden="true" />
            <span>Share</span>
          </button>
        </div>

        {onNext && (
          <button
            type="button"
            onClick={onNext}
            className="clay-btn-secondary inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold text-[#7865D9] whitespace-nowrap"
          >
            <span>{nextLabel}</span>
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        )}
      </div>
    </article>
  );
}
