import { ArrowRight, Heart, RefreshCw, Smile } from 'lucide-react';
import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { getFeaturedMemeIndex, STARTUP_MEMES } from '../../data/memesData';
import { useMemeLikes } from '../../hooks/useMemeLikes';
import { MemeVisual } from './MemeVisual';

export function FounderMoodWidget() {
  const initialIdx = useMemo(() => getFeaturedMemeIndex(STARTUP_MEMES.length), []);
  const [index, setIndex] = useState(initialIdx);
  const { isLiked, toggleLike } = useMemeLikes();

  const meme = STARTUP_MEMES[index] ?? STARTUP_MEMES[0];
  const liked = isLiked(meme.id);

  const handleNextMeme = () => {
    setIndex((prev) => (prev + 1) % STARTUP_MEMES.length);
  };

  return (
    <section className="clay-card p-6 space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <span className="flex h-9 w-9 items-center justify-center rounded-2xl bg-[#E9B96D]/25 text-[#7A5210]">
            <Smile className="h-5 w-5" aria-hidden="true" />
          </span>
          <div>
            <h3 className="font-display text-base font-bold text-[#25243A]">
              Founder Mood 😂
            </h3>
            <p className="text-xs text-[#77758D]">
              {index === initialIdx ? 'Featured Meme of the Day' : meme.category}
            </p>
          </div>
        </div>

        <Link
          to="/app/founder-mood"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#7865D9] hover:underline whitespace-nowrap"
        >
          <span>Explore Meme Zone</span>
          <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
        </Link>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-12 gap-5 items-center">
        <div className="md:col-span-5">
          <MemeVisual
            scene={meme.scene}
            topLabel={meme.topLabel}
            bottomLabel={meme.bottomLabel}
            compact
          />
        </div>

        <div className="md:col-span-7 space-y-3">
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-lg bg-[#A69AEF]/20 px-2.5 py-0.5 text-xs font-semibold text-[#5D4BC4]">
              {meme.category}
            </span>
          </div>
          <h4 className="font-display text-base font-bold text-[#25243A]">
            {meme.title}
          </h4>
          <p className="text-sm text-[#77758D] leading-relaxed">{meme.caption}</p>

          <div className="flex flex-wrap items-center gap-2.5 pt-1">
            <button
              type="button"
              onClick={handleNextMeme}
              className="clay-btn-secondary inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold whitespace-nowrap"
            >
              <RefreshCw className="h-3.5 w-3.5 text-[#7865D9]" aria-hidden="true" />
              <span>Next Meme</span>
            </button>

            <button
              type="button"
              onClick={() => toggleLike(meme.id)}
              aria-pressed={liked}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold transition-all whitespace-nowrap ${
                liked
                  ? 'bg-rose-500/15 text-rose-600 dark:text-rose-300 border border-rose-400/30'
                  : 'clay-btn-secondary text-[#77758D]'
              }`}
            >
              <Heart className={`h-3.5 w-3.5 ${liked ? 'fill-current' : ''}`} aria-hidden="true" />
              <span className="font-mono tabular-nums">{meme.baseLikes + (liked ? 1 : 0)}</span>
            </button>

            <Link
              to="/app/founder-mood"
              className="clay-btn-primary inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold whitespace-nowrap"
            >
              <span>Open Gallery</span>
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}
