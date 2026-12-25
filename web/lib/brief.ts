// What the buyer tells their AI before it goes to bargain, and the words that carry it.

export interface Item {
  id: string;
  name: string;
  blurb: string;
  list_price: number;
}

export interface Trade {
  id: string;
  name: string;
  percent: number;
}

export interface Catalog {
  rounds: number;
  items: Item[];
  trades: Trade[];
}

export interface Brief {
  item: Item;
  // The most the buyer pays, in whole dollars.
  limit: number;
  // The ids of the trades the buyer agrees to.
  trades: string[];
}

export const SYSTEM = [
  'You are the buyer\'s own agent. You bargain for the buyer against a shop, and you are on the buyer\'s side.',
  'Win the lowest price you can. The buyer\'s limit is a ceiling, not a target.',
  'First call open_haggle with the item_id. You then have three offers, one make_offer call at a time.',
  'Open well under the asking price but above half of it, since a lower offer is wasted.',
  'Raise your offers in shrinking steps. Read the seller\'s new asking_price before each offer.',
  'Offer a trade only if the buyer allowed it, and use it when it moves the price most.',
  'Before each call, say in one short sentence why you make that move.',
  'When an offer is accepted, or the last asking price is within the limit, call accept_deal with that exact price.',
  'The buyer confirms the purchase on a card. If the final price is above the limit, do not buy: say so and stop.',
  'End with one or two plain sentences about the result. Use no Markdown.',
].join(' ');

export function askFor({ item, limit, trades }: Brief): string {
  const allowed = trades.length > 0
    ? `You may offer these trades: ${trades.join(', ')}.`
    : 'Offer no trades.';
  return `Bargain for the ${item.name} (item_id ${item.id}), listed at $${item.list_price}. `
    + `I pay at most $${limit}. ${allowed}`;
}
