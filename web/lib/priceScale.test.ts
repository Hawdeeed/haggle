import assert from 'node:assert/strict';
import { test } from 'node:test';
import { priceScale } from './priceScale.ts';

const frame = { width: 640, height: 280, left: 48, right: 112, top: 16, bottom: 32 };

test('every price is inside the plot, higher prices higher up', () => {
  const { x, y, ticks } = priceScale([420, 300, 215], 4, frame);
  assert.deepEqual(ticks, [200, 300, 400, 500]);
  assert.equal(x(0), 48);
  assert.equal(x(3), 528);
  assert.ok(y(420) < y(300));
  for (const price of [420, 300, 215]) {
    assert.ok(y(price) >= 16 && y(price) <= 248);
  }
});

test('equal prices still give the axis a height', () => {
  const { y, ticks } = priceScale([120, 120], 4, frame);
  assert.ok(ticks.length >= 2);
  assert.ok(Number.isFinite(y(120)));
});
