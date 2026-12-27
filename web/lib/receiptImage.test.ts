import assert from 'node:assert/strict';
import { test } from 'node:test';
import { receiptWords } from './receiptImage.ts';

const receipt = { order: 'HG-1', item: 'Rug', price: 285, listPrice: 420, saved: 135, lowest: 280, score: 96 };

test('the picture says who bargained, and leaves the order number out', () => {
  const words = receiptWords(receipt, 'ai', 'The regular');
  assert.equal(words.headline, 'My AI haggled $420 down to $285');
  assert.equal(words.item, 'Rug, from The regular');
  assert.equal(words.score, 'My AI won 96% of the room the seller had to give');
  assert.doesNotMatch(JSON.stringify(words), /HG-1/);
  assert.equal(receiptWords(receipt, 'you', 'The regular').headline, 'I haggled $420 down to $285');
});

test('a deal at the list price does not claim a haggle', () => {
  const full = { ...receipt, price: 420, saved: 0, score: 0 };
  assert.equal(receiptWords(full, 'you', 'The regular').headline, 'I paid the full $420');
});
