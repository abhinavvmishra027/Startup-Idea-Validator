import {
  ChevronLeft,
  ChevronRight,
  Copy,
  Heart,
  Share2,
  Shuffle,
  Smile,
  Sparkles,
} from 'lucide-react';
import { motion } from 'motion/react';
import { useMemo, useState } from 'react';
import { EmptyState } from '../components/common/EmptyState';
import { MemeCard } from '../components/memes/MemeCard';
import { MemeVisual } from '../components/memes/MemeVisual';
import { useValidator } from '../context/ValidatorContext';
import {
  getFeaturedMemeIndex,
  MEME_CATEGORIES,
  STARTUP_MEMES,
  type MemeCategory,
  type StartupMeme,
} from '../data/memesData';
import { useMemeLikes } from '../hooks/useMemeLikes';
import { shareStartupMeme } from '../services/memeShareService';

type CategoryFilter = 'All' | 'Liked' | MemeCategory;

export function FounderMoodPage() {
  const { notify } = useValidator();
  const { likedIds, isLiked, toggleLike } = useMemeLikes();

  const featuredDailyIdx = useMemo(() => getFeaturedMemeIndex(STARTUP_MEMES.length), []);
  const [spotlightIdx, setSpotlightIdx] = useState<number>(featuredDailyIdx);
  const [selectedCategory, setSelectedCategory] = useState<CategoryFilter>('All');

  const featuredMeme = STARTUP_MEMES[featuredDailyIdx];
  const spotlightMeme = STARTUP_MEMES[spotlightIdx] ?? featuredMeme;

  const filteredMemes = useMemo(() => {
    if (selectedCategory === 'All') return STARTUP_MEMES;
    if (selectedCategory === 'Liked') {
      return STARTUP_MEMES.filter((m) => likedIds.includes(m.id));
    }
    return STARTUP_MEMES.filter((m) => m.category === selectedCategory);
  }, [selectedCategory, likedIds]);

  const handleNext = () => {
    setSpotlightIdx((prev) => (prev + 1) % STARTUP_MEMES.length);
  };

  const handlePrev = () => {
    setSpotlightIdx((prev) => (prev - 1 + STARTUP_MEMES.length) % STARTUP_MEMES.length);
  };

  const handleRandom = () => {
    if (STARTUP_MEMES.length <= 1) return;
    let next = spotlightIdx;
    while (next === spotlightIdx) {
      next = Math.floor(Math.random() * STARTUP_MEMES.length);
    }
    setSpotlightIdx(next);
  };

  const handleShare = async (meme: StartupMeme) => {
    const result = await shareStartupMeme(meme);
    if (result === 'shared') {
      notify('Meme shared successfully.');
    } else if (result === 'copied') {
      notify('Meme caption copied to clipboard.');
    } else {
      notify('Unable to access share or clipboard in this browser.', 'error');
    }
  };

  const handleCopyCaption = async (meme: StartupMeme) => {
    try {
      await navigator.clipboard.writeText(`${meme.title} — ${meme.caption}`);
      notify('Meme caption copied to clipboard.');
    } catch {
      notify('Clipboard unavailable in this browser.', 'error');
    }
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.2 }}
      className="space-y-8"
    >
      {/* Header */}
      <section className="clay-card p-6 sm:p-8 flex flex-col lg:flex-row lg:items-center justify-between gap-5">
        <div className="space-y-1.5 max-w-2xl">
          <div className="inline-flex items-center gap-2 text-xs font-semibold text-[#7865D9]">
            <Smile className="h-4 w-4" aria-hidden="true" />
            <span>Startup Meme Zone · {STARTUP_MEMES.length} Original Relatable Cards</span>
          </div>
          <h2 className="font-display text-2xl font-bold text-[#25243A]">
            Founder Mood 😂
          </h2>
          <p className="text-sm text-[#77758D] leading-relaxed">
            Take a breather between customer interviews and assumption testing. Filter by founder struggle, save your favorites, or share with your co-founder.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={handleRandom}
            className="clay-btn-primary inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold whitespace-nowrap"
          >
            <Shuffle className="h-4 w-4" aria-hidden="true" />
            <span>Random Meme</span>
          </button>
          <button
            type="button"
            onClick={() => setSpotlightIdx(featuredDailyIdx)}
            className="clay-btn-secondary inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold whitespace-nowrap"
          >
            <Sparkles className="h-4 w-4 text-[#7865D9]" aria-hidden="true" />
            <span>Meme of the Day</span>
          </button>
        </div>
      </section>

      {/* Featured / Spotlight Interactive Deck */}
      <section className="clay-card p-6 sm:p-8 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-xl bg-[#E9B96D]/25 px-3 py-1 text-xs font-semibold text-[#7A5210]">
              {spotlightIdx === featuredDailyIdx
                ? 'Featured Meme of the Day'
                : `Spotlight #${spotlightIdx + 1} of ${STARTUP_MEMES.length}`}
            </span>
            <span className="rounded-xl bg-[#A69AEF]/20 px-3 py-1 text-xs font-semibold text-[#5D4BC4]">
              {spotlightMeme.category}
            </span>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handlePrev}
              aria-label="Previous meme"
              className="clay-btn-secondary inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold"
            >
              <ChevronLeft className="h-4 w-4" aria-hidden="true" />
              <span>Previous</span>
            </button>
            <button
              type="button"
              onClick={handleNext}
              aria-label="Next meme"
              className="clay-btn-secondary inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold"
            >
              <span>Next</span>
              <ChevronRight className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
          <div className="lg:col-span-6">
            <MemeVisual
              scene={spotlightMeme.scene}
              topLabel={spotlightMeme.topLabel}
              bottomLabel={spotlightMeme.bottomLabel}
            />
          </div>

          <div className="lg:col-span-6 space-y-4">
            <h3 className="font-display text-xl sm:text-2xl font-bold text-[#25243A]">
              {spotlightMeme.title}
            </h3>
            <p className="clay-inset p-4 text-sm sm:text-base text-[#25243A] leading-relaxed">
              {spotlightMeme.caption}
            </p>

            <div className="flex flex-wrap items-center gap-2.5 pt-1">
              <button
                type="button"
                onClick={() => toggleLike(spotlightMeme.id)}
                aria-pressed={isLiked(spotlightMeme.id)}
                className={`inline-flex items-center gap-2 px-4 py-2 rounded-2xl text-xs font-semibold transition-all whitespace-nowrap ${
                  isLiked(spotlightMeme.id)
                    ? 'bg-rose-500/15 text-rose-600 dark:text-rose-300 border border-rose-400/30'
                    : 'clay-btn-secondary'
                }`}
              >
                <Heart
                  className={`h-4 w-4 ${isLiked(spotlightMeme.id) ? 'fill-current' : ''}`}
                  aria-hidden="true"
                />
                <span>
                  {isLiked(spotlightMeme.id) ? 'Liked' : 'Like'} (
                  {spotlightMeme.baseLikes + (isLiked(spotlightMeme.id) ? 1 : 0)})
                </span>
              </button>

              <button
                type="button"
                onClick={() => handleShare(spotlightMeme)}
                className="clay-btn-secondary inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold whitespace-nowrap"
              >
                <Share2 className="h-4 w-4 text-[#7865D9]" aria-hidden="true" />
                <span>Share</span>
              </button>

              <button
                type="button"
                onClick={() => handleCopyCaption(spotlightMeme)}
                className="clay-btn-secondary inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold whitespace-nowrap"
              >
                <Copy className="h-4 w-4 text-[#7865D9]" aria-hidden="true" />
                <span>Copy Caption</span>
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* Category Filter Bar */}
      <section className="space-y-5">
        <div className="clay-panel p-4 flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setSelectedCategory('All')}
            className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold transition-all whitespace-nowrap ${
              selectedCategory === 'All'
                ? 'clay-btn-primary'
                : 'bg-white/75 text-[#77758D] hover:text-[#25243A]'
            }`}
          >
            All ({STARTUP_MEMES.length})
          </button>

          {MEME_CATEGORIES.map((category) => (
            <button
              key={category}
              type="button"
              onClick={() => setSelectedCategory(category)}
              className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold transition-all whitespace-nowrap ${
                selectedCategory === category
                  ? 'clay-btn-primary'
                  : 'bg-white/75 text-[#77758D] hover:text-[#25243A]'
              }`}
            >
              {category}
            </button>
          ))}

          <button
            type="button"
            onClick={() => setSelectedCategory('Liked')}
            className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold transition-all whitespace-nowrap ${
              selectedCategory === 'Liked'
                ? 'clay-btn-primary'
                : 'bg-white/75 text-[#77758D] hover:text-[#25243A]'
            }`}
          >
            Liked ({likedIds.length})
          </button>
        </div>

        {/* Responsive Meme Gallery */}
        {filteredMemes.length === 0 ? (
          <EmptyState
            icon={Heart}
            title="No liked memes yet"
            description="Tap the heart button on any startup meme to save your favorites here across browser refreshes."
            actionLabel="Browse All Memes"
            onAction={() => setSelectedCategory('All')}
          />
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
            {filteredMemes.map((meme) => {
              const idxInAll = STARTUP_MEMES.findIndex((m) => m.id === meme.id);
              return (
                <MemeCard
                  key={meme.id}
                  meme={meme}
                  liked={isLiked(meme.id)}
                  onToggleLike={toggleLike}
                  onShare={handleShare}
                  featuredBadge={
                    idxInAll === featuredDailyIdx ? 'Meme of the Day' : undefined
                  }
                  onNext={() => {
                    const nextIdx = (idxInAll + 1) % STARTUP_MEMES.length;
                    setSpotlightIdx(nextIdx);
                    window.scrollTo({ top: 0, behavior: 'smooth' });
                  }}
                  nextLabel="Next meme"
                />
              );
            })}
          </div>
        )}
      </section>
    </motion.div>
  );
}
