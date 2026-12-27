// Keeps the scores in the browser's storage. The page renders on the server first, so they are read after it mounts.

import { useCallback, useEffect, useState } from 'react';
import { addScore, parseScores } from '../lib/scores.ts';
import type { Score } from '../lib/scores.ts';

const SCORES_KEY = 'haggle-scores';

function read(): Score[] {
  try {
    return parseScores(localStorage.getItem(SCORES_KEY));
  } catch {
    return [];
  }
}

function write(scores: Score[]): void {
  try {
    localStorage.setItem(SCORES_KEY, JSON.stringify(scores));
  } catch {
    // A browser that blocks storage shows the scores until the page closes.
  }
}

export function useScores() {
  const [scores, setScores] = useState<Score[]>([]);
  useEffect(() => setScores(read()), []);

  // Reads the storage again first, since another tab may have closed a deal.
  const add = useCallback((score: Score) => {
    setScores((shown) => {
      const kept = read();
      const next = addScore(kept.length > 0 ? kept : shown, score);
      write(next);
      return next;
    });
  }, []);
  const clear = useCallback(() => {
    write([]);
    setScores([]);
  }, []);
  return { scores, add, clear };
}
