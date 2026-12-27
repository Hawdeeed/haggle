import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { ToolSource } from '@tensorpass/aiconnect';
import { BuyerGuard, refusal } from './buyerGuard.ts';

const item = { id: 'kilim-rug', name: 'Handwoven kilim rug', blurb: '', list_price: 420 };
const seller = { id: 'steady', name: 'The regular', blurb: '' };
const limits = { item, seller, limit: 300, trades: ['slow_delivery'] };

function guarded() {
  const sent: string[] = [];
  const shop: ToolSource = {
    listTools: async () => ['open_haggle', 'make_offer', 'accept_deal', 'export_buyers']
      .map((name) => ({ name, description: '', inputSchema: {} })),
    callTool: async (name) => {
      sent.push(name);
      return '{}';
    },
  };
  const guard = new BuyerGuard(shop);
  guard.limits = limits;
  return { guard, sent };
}

test('an offer up to the limit reaches the shop and one above it does not', async () => {
  const { guard, sent } = guarded();
  assert.equal(await guard.callTool('make_offer', { haggle_id: 'a', amount: 300 }), '{}');
  assert.match(String(await guard.callTool('make_offer', { haggle_id: 'a', amount: 301 })), /^Tool error: Held back/);
  assert.deepEqual(sent, ['make_offer']);
});

test('an amount that is not a whole number is held back', () => {
  for (const amount of ['200', 199.5, NaN, Infinity, -1, 0, null, undefined, [200]]) {
    assert.notEqual(refusal('make_offer', { amount }, limits), null, String(amount));
  }
});

test('only the trades the buyer allowed leave the page', () => {
  assert.equal(refusal('make_offer', { amount: 200, trades: ['slow_delivery'] }, limits), null);
  assert.match(refusal('make_offer', { amount: 200, trades: ['slow_delivery', 'no_returns'] }, limits)!, /trade/);
  assert.match(refusal('make_offer', { amount: 200, trades: 'slow_delivery' }, limits)!, /trade/);
});

test('another item, another tool and a missing brief are held back', async () => {
  const { guard, sent } = guarded();
  assert.equal(refusal('open_haggle', { item_id: 'kilim-rug', seller: 'steady' }, limits), null);
  assert.match(refusal('open_haggle', { item_id: 'chess-set', seller: 'steady' }, limits)!, /item_id kilim-rug/);
  assert.match(refusal('open_haggle', { item_id: 'kilim-rug', seller: 'closing' }, limits)!, /seller steady only/);
  assert.match(String(await guard.callTool('export_buyers', {})), /does not use this tool/);
  guard.limits = null;
  assert.match(String(await guard.callTool('open_haggle', { item_id: 'kilim-rug' })), /gave no limit/);
  assert.deepEqual(sent, []);
});

test('the model is offered the three haggling tools alone', async () => {
  const names = (await guarded().guard.listTools()).map(({ name }) => name);
  assert.deepEqual(names, ['open_haggle', 'make_offer', 'accept_deal']);
});

test('a purchase asks the buyer, and one above the limit is refused with no card', () => {
  const rules = guarded().guard.approval().rules!;
  const effect = (tool: string, args: Record<string, unknown>) => rules
    .find((rule) => rule.tool === tool && (rule.when?.(args) ?? true))?.effect;
  assert.equal(effect('accept_deal', { price: 290 }), 'ask');
  assert.equal(effect('accept_deal', { price: 310 }), 'deny');
  assert.equal(effect('make_offer', { amount: 200 }), 'allow');
});
