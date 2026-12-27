import assert from 'node:assert/strict';
import { test } from 'node:test';
import { toolError } from '@tensorpass/aiconnect';
import { HELD_BACK } from './buyerGuard.ts';
import { failed, readNegotiation } from './negotiation.ts';

const activity = (name: string, result: unknown) => ({
  call: { id: name, name, arguments: {} },
  result: typeof result === 'string' || result === null ? result : JSON.stringify(result),
});
const table = { haggle_id: 'a', list_price: 420, asking_price: 420, lowball_below: 210, rounds_left: 3, trades: [] };
const offer = { ...table, status: 'countered', your_offer: 250, asking_price: 372, rounds_left: 2, seller_says: 'Closer.' };

test('the rounds and the asking price come from the shop\'s answers', () => {
  const state = readNegotiation([activity('open_haggle', table), activity('make_offer', offer)]);
  assert.equal(state.asking, 372);
  assert.equal(state.roundsLeft, 2);
  assert.equal(state.haggleId, 'a');
  assert.equal(state.lowballBelow, 210);
  assert.deepEqual(state.rounds, [{ offer: 250, asking: 372, status: 'countered', trades: [], says: 'Closer.' }]);
});

test('a call that is running, failed or unreadable changes nothing', () => {
  const state = readNegotiation([
    activity('open_haggle', table), activity('make_offer', null), activity('make_offer', toolError('no')),
    activity('make_offer', 'not json'),
  ]);
  assert.equal(state.rounds.length, 0);
  assert.equal(state.asking, 420);
});

test('a call with no readable answer counts as failed', () => {
  assert.equal(failed(activity('make_offer', offer)), false);
  assert.equal(failed(activity('make_offer', toolError('no'))), true);
  assert.equal(failed(activity('make_offer', null)), true);
});

test('a call the guard stopped is listed', () => {
  const { heldBack } = readNegotiation([activity('make_offer', toolError(`${HELD_BACK}: too much.`))]);
  assert.deepEqual(heldBack, [`${HELD_BACK}: too much.`]);
});

test('a purchase gives the receipt, and a new haggle clears it', () => {
  const bought = { order: 'HG-1', item: 'Rug', price: 300, list_price: 420, saved: 120, seller_lowest: 280, score: 86 };
  const calls = [activity('open_haggle', table), activity('make_offer', offer), activity('accept_deal', bought)];
  assert.deepEqual(readNegotiation(calls).receipt, {
    order: 'HG-1', item: 'Rug', price: 300, listPrice: 420, saved: 120, lowest: 280, score: 86,
  });
  const again = readNegotiation([...calls, activity('open_haggle', table)]);
  assert.equal(again.receipt, null);
  assert.equal(again.rounds.length, 0);
});
