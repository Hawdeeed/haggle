// The deals closed in this browser, and how each player did. A player is the visitor or one AI model. Nothing here
// leaves the browser.

export interface Score {
  // The shop's order number, so a deal the page reads again after a reload counts once.
  order: string;
  player: string;
  item: string;
  seller: string;
  price: number;
  // The share of the seller's room the player won, in percent.
  score: number;
}

export interface Standing {
  player: string;
  deals: number;
  average: number;
  best: Score;
}

// The oldest deals go first when the list is full.
export const KEPT = 200;

const TEXTS = ['order', 'player', 'item', 'seller'] as const;

function isScore(value: unknown): value is Score {
  const entry = value as Partial<Score> | null;
  return typeof entry === 'object' && entry !== null
    && TEXTS.every((field) => typeof entry[field] === 'string')
    && Number.isFinite(entry.price) && Number.isFinite(entry.score);
}

export function parseScores(text: string | null): Score[] {
  try {
    const value: unknown = JSON.parse(text ?? '[]');
    return Array.isArray(value) ? value.filter(isScore) : [];
  } catch {
    return [];
  }
}

export function addScore(scores: Score[], score: Score): Score[] {
  return scores.some(({ order }) => order === score.order) ? scores : [...scores, score].slice(-KEPT);
}

// The players from the best average to the worst. Of two equal averages, the one over more deals comes first.
export function standings(scores: Score[]): Standing[] {
  const players = Map.groupBy(scores, ({ player }) => player);
  return [...players].map(([player, deals]) => ({
    player,
    deals: deals.length,
    average: Math.round(deals.reduce((sum, { score }) => sum + score, 0) / deals.length),
    best: deals.reduce((best, deal) => (deal.score > best.score ? deal : best)),
  })).sort((a, b) => b.average - a.average || b.deals - a.deals);
}
