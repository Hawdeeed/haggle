'use client';

// How the visitor and each of their AI models did, best average first.

import { standings } from '../lib/scores.ts';
import type { Score } from '../lib/scores.ts';

export function Scoreboard({ scores, onClear }: { scores: Score[]; onClear: () => void }) {
  if (scores.length === 0) {
    return null;
  }
  return (
    <section className="scoreboard" aria-labelledby="scoreboard-title">
      <h2 id="scoreboard-title">Who bargains best</h2>
      <p className="help">
        A score is the share of the seller&apos;s room a player won. The scores stay in this browser.
      </p>
      <div className="ledger">
        <table>
          <thead>
            <tr>
              <th scope="col">Player</th><th scope="col">Average</th><th scope="col">Deals</th>
              <th scope="col">Best deal</th>
            </tr>
          </thead>
          <tbody>
            {standings(scores).map(({ player, deals, average, best }) => (
              <tr key={player}>
                <th scope="row">{player}</th>
                <td>{average}%</td>
                <td>{deals}</td>
                <td>{best.score}%<small>{best.item} for ${best.price}, from {best.seller}</small></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <button type="button" className="secondary" onClick={onClear}>Clear the scores</button>
    </section>
  );
}
