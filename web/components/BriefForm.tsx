'use client';

// The buyer's brief: the item, who sells it, the most they pay, and what they are ready to give up.

import { useState } from 'react';
import type { FormEvent, ReactNode } from 'react';
import type { Brief, Catalog, Item } from '../lib/brief.ts';
import { ItemMark } from './ItemMark.tsx';

interface BriefFormProps {
  catalog: Catalog;
  // Sends the brief, or null while no AI can answer it.
  onSend: ((brief: Brief) => void) | null;
  // Starts a haggle the buyer plays without an AI.
  onByHand: (brief: Brief) => void;
  // Shown in place of the button while no AI can answer.
  connect: ReactNode;
}

// A limit to start from: the buyer hopes for about a quarter off.
const startingLimit = (item: Item) => Math.round((item.list_price * 0.76) / 5) * 5;

export function BriefForm({ catalog, onSend, onByHand, connect }: BriefFormProps) {
  const [item, setItem] = useState(catalog.items[0]!);
  const [seller, setSeller] = useState(catalog.sellers[0]!);
  const [limit, setLimit] = useState(String(startingLimit(item)));
  const [trades, setTrades] = useState<string[]>([]);
  const amount = Number(limit);
  const valid = Number.isInteger(amount) && amount > 0 && amount <= item.list_price;

  const brief = { item, seller, limit: amount, trades };

  const choose = (next: Item) => {
    setItem(next);
    setLimit(String(startingLimit(next)));
  };
  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (valid) {
      onSend?.(brief);
    }
  };

  return (
    <form className="brief" onSubmit={submit}>
      <fieldset className="stall">
        <legend>What do you want?</legend>
        {catalog.items.map((option) => (
          <label key={option.id} className="item">
            <input type="radio" name="item" checked={option.id === item.id} onChange={() => choose(option)} />
            <ItemMark id={option.id} />
            <span className="item-name">{option.name}</span>
            <span className="item-blurb">{option.blurb}</span>
            <span className="item-price">${option.list_price}</span>
          </label>
        ))}
      </fieldset>

      <fieldset className="sellers">
        <legend>Who are you up against?</legend>
        {catalog.sellers.map((option) => (
          <label key={option.id} className="seller-choice">
            <input type="radio" name="seller" checked={option.id === seller.id} onChange={() => setSeller(option)} />
            <span className="item-name">{option.name}</span>
            <span className="item-blurb">{option.blurb}</span>
          </label>
        ))}
      </fieldset>

      <div className="terms">
        <div>
          <label className="term-title" htmlFor="limit">The most you will pay</label>
          <div className="money">
            <span aria-hidden="true">$</span>
            <input
              id="limit" inputMode="numeric" autoComplete="off" value={limit} aria-invalid={!valid}
              aria-describedby="limit-help" onChange={(event) => setLimit(event.target.value.trim())}
            />
          </div>
          <p id="limit-help" className={valid ? 'help' : 'help help-error'}>
            {valid
              ? 'Only your AI sees this number. The shop never receives it, and this page stops any offer above it.'
              : `Enter whole dollars, from $1 to the list price of $${item.list_price}.`}
          </p>
        </div>
        <fieldset className="trades">
          <legend className="term-title">What you would give up for a better price</legend>
          {catalog.trades.map((trade) => (
            <label key={trade.id}>
              <input
                type="checkbox" checked={trades.includes(trade.id)}
                onChange={({ target }) => setTrades((current) => (target.checked
                  ? [...current, trade.id]
                  : current.filter((id) => id !== trade.id)))}
              />
              {trade.name}
            </label>
          ))}
        </fieldset>
        <div className="send">
          {onSend ? <button type="submit" className="primary" disabled={!valid}>Send my AI to bargain</button> : connect}
          <button type="button" className="secondary" disabled={!valid} onClick={() => onByHand(brief)}>
            Bargain myself
          </button>
        </div>
      </div>
    </form>
  );
}
