import { useCallback, useEffect, useState } from 'react';

const LIKED_MEMES_KEY = 'siv_liked_memes_v1';

function loadLikedIds(): string[] {
  try {
    const raw = localStorage.getItem(LIKED_MEMES_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((x): x is string => typeof x === 'string') : [];
  } catch {
    return [];
  }
}

export function useMemeLikes() {
  const [likedIds, setLikedIds] = useState<string[]>(loadLikedIds);

  useEffect(() => {
    try {
      localStorage.setItem(LIKED_MEMES_KEY, JSON.stringify(likedIds));
    } catch {
      // Ignore storage quota errors
    }
  }, [likedIds]);

  const isLiked = useCallback(
    (memeId: string) => likedIds.includes(memeId),
    [likedIds]
  );

  const toggleLike = useCallback((memeId: string) => {
    setLikedIds((prev) =>
      prev.includes(memeId)
        ? prev.filter((id) => id !== memeId)
        : [...prev, memeId]
    );
  }, []);

  return {
    likedIds,
    isLiked,
    toggleLike,
  };
}
