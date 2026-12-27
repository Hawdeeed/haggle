// Draws a receipt as a picture to share. It holds only what the shop put on the receipt: the buyer's limit, their AI
// provider and the order number stay out of it.

import type { Player, Receipt } from './negotiation.ts';

export const SIZE = { width: 1200, height: 630 };
const MARGIN = 80;
const INNER = SIZE.width - 2 * MARGIN;
const COLOR = { surface: '#f7f8f6', ink: '#171f20', muted: '#55605f', line: '#d5dad6', bar: '#2563a8' };

export interface ReceiptWords {
  headline: string;
  item: string;
  score: string;
  facts: [string, string][];
}

export function receiptWords(receipt: Receipt, player: Player, seller: string): ReceiptWords {
  const { item, price, listPrice, saved, lowest, score } = receipt;
  const who = player === 'ai' ? 'My AI' : 'I';
  return {
    headline: price < listPrice ? `${who} haggled $${listPrice} down to $${price}` : `${who} paid the full $${price}`,
    item: `${item}, from ${seller}`,
    score: `${who} won ${score}% of the room the seller had to give`,
    facts: [['List price', `$${listPrice}`], ['Saved', `$${saved}`], ['Seller\'s secret lowest', `$${lowest}`]],
  };
}

// The largest size, up to `size`, at which the text fits the width.
function fit(context: CanvasRenderingContext2D, text: string, weight: number, size: number, family: string): void {
  context.font = `${weight} ${size}px ${family}`;
  const width = context.measureText(text).width;
  if (width > INNER) {
    context.font = `${weight} ${Math.floor((size * INNER) / width)}px ${family}`;
  }
}

export function drawReceipt(
  context: CanvasRenderingContext2D, words: ReceiptWords, score: number, display: string,
): void {
  const text = 'system-ui, sans-serif';
  context.fillStyle = COLOR.surface;
  context.fillRect(0, 0, SIZE.width, SIZE.height);
  context.textBaseline = 'alphabetic';

  context.fillStyle = COLOR.ink;
  context.font = `700 36px ${display}`;
  context.fillText('Haggle', MARGIN, 104);
  fit(context, words.headline, 700, 84, display);
  context.fillText(words.headline, MARGIN, 236);
  context.fillStyle = COLOR.muted;
  fit(context, words.item, 400, 34, text);
  context.fillText(words.item, MARGIN, 292);

  const bar = { y: 352, height: 20 };
  context.fillStyle = COLOR.line;
  context.fillRect(MARGIN, bar.y, INNER, bar.height);
  context.fillStyle = COLOR.bar;
  context.fillRect(MARGIN, bar.y, (INNER * Math.min(100, Math.max(0, score))) / 100, bar.height);
  context.fillStyle = COLOR.ink;
  fit(context, words.score, 600, 32, text);
  context.fillText(words.score, MARGIN, 420);

  words.facts.forEach(([name, value], index) => {
    const x = MARGIN + (index * INNER) / words.facts.length;
    context.fillStyle = COLOR.muted;
    context.font = `400 26px ${text}`;
    context.fillText(name, x, 504);
    context.fillStyle = COLOR.ink;
    context.font = `700 44px ${display}`;
    context.fillText(value, x, 556);
  });
}
