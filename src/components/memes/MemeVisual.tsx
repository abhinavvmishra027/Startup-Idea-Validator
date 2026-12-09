import type { MemeSceneId } from '../../data/memesData';

interface MemeVisualProps {
  scene: MemeSceneId;
  topLabel: string;
  bottomLabel: string;
  compact?: boolean;
}

const SCENE_BADGE_MAP: Record<MemeSceneId, { emoji: string; sub: string; tint: string }> = {
  friends_nodding: { emoji: '😎👍', sub: 'Zero paid signups', tint: 'from-[#A69AEF]/35 to-[#B9D9F5]/45' },
  palette_overthink: { emoji: '🎨✨', sub: '47 shades of lavender', tint: 'from-[#7865D9]/25 to-[#A69AEF]/35' },
  ai_budget: { emoji: '🤖💸', sub: 'Runway check failed', tint: 'from-[#E9B96D]/35 to-[#A69AEF]/30' },
  '2am_9am_java': { emoji: '🌙☕', sub: 'Exam vs. Unicorn', tint: 'from-[#7865D9]/30 to-[#B9D9F5]/35' },
  code_works_magic: { emoji: '💻🔮', sub: 'Production miracle', tint: 'from-[#70B99A]/30 to-[#B9D9F5]/40' },
  nice_bro_validation: { emoji: '🤝😅', sub: 'False positive alert', tint: 'from-[#E9B96D]/35 to-[#70B99A]/25' },
  empty_wallet_deck: { emoji: '📊🍜', sub: 'TAM vs. Ramen', tint: 'from-[#A69AEF]/30 to-[#E9B96D]/30' },
  scope_creep_rocket: { emoji: '🚀🧱', sub: '12 extra features', tint: 'from-[#7865D9]/25 to-[#70B99A]/30' },
  wrapper_pitch: { emoji: '⚡🧠', sub: 'Slide deck magic', tint: 'from-[#B9D9F5]/45 to-[#A69AEF]/35' },
  pivot_whiteboard: { emoji: '📝🔄', sub: 'Reality hit hard', tint: 'from-[#E9B96D]/30 to-[#B9D9F5]/35' },
  dorm_hackathon: { emoji: '⏱️🔥', sub: 'Demo in 3 mins', tint: 'from-[#7865D9]/30 to-[#E9B96D]/30' },
  commit_sunday: { emoji: '🛠️😵', sub: 'CSS butterfly effect', tint: 'from-[#A69AEF]/30 to-[#70B99A]/30' },
  ramen_runway: { emoji: '☕📈', sub: 'Founder fuel', tint: 'from-[#E9B96D]/35 to-[#A69AEF]/25' },
  survey_ghosted: { emoji: '📋🧐', sub: 'Excel wins again', tint: 'from-[#70B99A]/30 to-[#A69AEF]/30' },
};

export function MemeVisual({
  scene,
  topLabel,
  bottomLabel,
  compact = false,
}: MemeVisualProps) {
  const cfg = SCENE_BADGE_MAP[scene];

  return (
    <div
      className={`relative overflow-hidden rounded-2xl border border-white/70 dark:border-[#37364C] bg-gradient-to-br ${cfg.tint} ${
        compact ? 'p-3.5 min-h-[146px]' : 'p-4 sm:p-5 min-h-[195px]'
      } flex flex-col justify-between gap-3 select-none`}
    >
      {/* Top classic meme caption bar */}
      <div className="rounded-xl bg-[#25243A]/90 dark:bg-[#151522]/90 px-3 py-1.5 text-center shadow-sm">
        <span className="font-mono text-[11px] font-bold tracking-wider text-white">
          {topLabel}
        </span>
      </div>

      {/* Original SVG + Claymorphism illustration center */}
      <div className="flex items-center justify-center gap-3 py-1">
        <div className="clay-card px-4 py-2.5 flex items-center gap-3">
          <span className={compact ? 'text-2xl' : 'text-3xl'} aria-hidden="true">
            {cfg.emoji}
          </span>
          <div className="text-left">
            <div className="font-display text-xs font-bold text-[#25243A]">
              {cfg.sub}
            </div>
            <div className="h-1.5 w-20 rounded-full bg-[#EBEAF5] mt-1.5 overflow-hidden">
              <div className="h-full w-2/3 rounded-full bg-gradient-to-r from-[#7865D9] to-[#70B99A]" />
            </div>
          </div>
        </div>
      </div>

      {/* Bottom classic meme punchline bar */}
      <div className="rounded-xl bg-white/85 dark:bg-[#252539]/95 border border-[#DCD9EE] dark:border-[#37364C] px-3 py-1.5 text-center shadow-xs">
        <span className="font-mono text-[11px] font-bold tracking-wide text-[#7865D9]">
          {bottomLabel}
        </span>
      </div>
    </div>
  );
}
