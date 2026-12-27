// Reads the haggle from the chat's tool calls. The page draws only what the shop answered, never what the model says
// happened, so a model that misreports a price cannot change the chart, the ledger or the receipt.

import { isToolError } from '@tensorpass/aiconnect';
import { HELD_BACK } from './buyerGuard.ts';

export interface Activity {
  call: { id: string; name: string; arguments: Record<string, unknown> };
  result: string | null;
}

export interface Round {
  offer: number;
  asking: number;
  status: 'accepted' | 'countered' | 'lowball';
  // Every trade made so far, as the shop counts them.
  trades: string[];
  says: string;
}

export interface Receipt {
  order: string;
  item: string;
  price: number;
  listPrice: number;
  saved: number;
  lowest: number;
  score: number;
}

// Whose offers they are: the buyer's AI, or the buyer.
export type Player = 'ai' | 'you';

export interface Negotiation {
  haggleId: string | null;
  listPrice: number | null;
  asking: number | null;
  roundsLeft: number | null;
  // An offer under this price uses a round and moves nothing.
  lowballBelow: number | null;
  rounds: Round[];
  // The calls the buyer's guard stopped.
  heldBack: string[];
  receipt: Receipt | null;
}

type Json = Record<string, unknown>;

function parse(result: string | null): Json | null {
  if (result === null || isToolError(result)) {
    return null;
  }
  try {
    const value: unknown = JSON.parse(result);
    return typeof value === 'object' && value !== null ? value as Json : null;
  } catch {
    return null;
  }
}

// Whether a finished call got no answer the page can read.
export function failed({ result }: Activity): boolean {
  return parse(result) === null;
}

export function readNegotiation(activities: Activity[]): Negotiation {
  const state: Negotiation = {
    haggleId: null, listPrice: null, asking: null, roundsLeft: null, lowballBelow: null, rounds: [], heldBack: [],
    receipt: null,
  };
  for (const { call, result } of activities) {
    if (result?.includes(HELD_BACK)) {
      state.heldBack.push(result.slice(result.indexOf(HELD_BACK)));
    }
    const data = parse(result);
    if (!data) {
      continue;
    }
    if (call.name === 'open_haggle') {
      state.rounds = [];
      state.receipt = null;
    }
    if (call.name === 'accept_deal') {
      state.receipt = {
        order: String(data.order), item: String(data.item), price: Number(data.price),
        listPrice: Number(data.list_price), saved: Number(data.saved), lowest: Number(data.seller_lowest),
        score: Number(data.score),
      };
      continue;
    }
    state.haggleId = String(data.haggle_id);
    state.lowballBelow = Number(data.lowball_below);
    state.listPrice = Number(data.list_price);
    state.asking = Number(data.asking_price);
    state.roundsLeft = Number(data.rounds_left);
    if (call.name === 'make_offer') {
      state.rounds.push({
        offer: Number(data.your_offer), asking: Number(data.asking_price), status: data.status as Round['status'],
        trades: data.trades as string[], says: String(data.seller_says),
      });
    }
  }
  return state;
}
