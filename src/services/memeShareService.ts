import type { StartupMeme } from '../data/memesData';

export async function shareStartupMeme(
  meme: StartupMeme
): Promise<'shared' | 'copied' | 'failed'> {
  const shareText = `${meme.title} — ${meme.caption} (#StartupIdeaValidator)`;

  if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
    try {
      await navigator.share({
        title: `Founder Mood: ${meme.title}`,
        text: shareText,
        url: window.location.href,
      });
      return 'shared';
    } catch (err) {
      // If user canceled native share sheet, don't overwrite clipboard unexpectedly
      if (err instanceof Error && err.name === 'AbortError') {
        return 'failed';
      }
      // Otherwise fall through to clipboard fallback
    }
  }

  if (
    typeof navigator !== 'undefined' &&
    navigator.clipboard &&
    typeof navigator.clipboard.writeText === 'function'
  ) {
    try {
      await navigator.clipboard.writeText(shareText);
      return 'copied';
    } catch {
      return 'failed';
    }
  }

  return 'failed';
}
