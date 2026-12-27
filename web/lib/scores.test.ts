import assert from 'node:assert/strict';
import { test } from 'node:test';
import { addScore, KEPT, parseScores, standings } from './scores.ts';
import type { Score } from './scores.ts';

const deal = (order: string, player: string, score: number): Score => ({
  order, player, score, item: 'Rug', seller: 'The regular', price: 300,
});

test('a deal read twice counts once', () => {
  const once = addScore([], deal('HG-1', 'You', 70));
  assert.equal(addScore(once, deal('HG-1', 'Your AI', 70)), once);
});

test('a full list drops its oldest deal', () => {
  const full = Array.from({ length: KEPT }, (_, index) => deal(`HG-${index}`, 'You', 50));
  const next = addScore(full, deal('HG-new', 'You', 60));
  assert.equal(next.length, KEPT);
  assert.equal(next[0]!.order, 'HG-1');
  assert.equal(next.at(-1)!.order, 'HG-new');
});

test('the players are ranked by average, then by the number of deals', () => {
  const ranked = standings([
    deal('1', 'You', 40), deal('2', 'You', 81), deal('3', 'A', 90), deal('4', 'B', 61), deal('5', 'B', 60),
    deal('6', 'B', 62),
  ]);
  assert.deepEqual(ranked.map(({ player, deals, average }) => [player, deals, average]), [
    ['A', 1, 90], ['B', 3, 61], ['You', 2, 61],
  ]);
  assert.equal(ranked[2]!.best.order, '2');
});

test('stored text that is damaged or of another shape is ignored', () => {
  assert.deepEqual(parseScores(null), []);
  assert.deepEqual(parseScores('{'), []);
  assert.deepEqual(parseScores('{"a":1}'), []);
  const good = deal('HG-1', 'You', 70);
  assert.deepEqual(parseScores(JSON.stringify([null, 3, { ...good, score: 'x' }, good])), [good]);
});
