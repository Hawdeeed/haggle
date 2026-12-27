'use client';

// The table for a buyer who bargains without an AI: the seller's words, a form for the next offer, and the choice to
// buy or walk away.

import { useState } from 'react';
import type { FormEvent } from 'react';
import type { Brief, Catalog } from '../lib/brief.ts';
import { HaggleTable, ReceiptCard } from './Table.tsx';
import type { HandHaggle } from './useHandHaggle.ts';

function OfferForm({ hand, brief, catalog }: { hand: HandHaggle; brief: Brief; catalog: Catalog }) {
  const { asking, roundsLeft, lowballBelow, rounds } = hand.negotiation;
  const [offer, setOffer] = useState('');
  const [added, setAdded] = useState<string[]>([]);
  const given = rounds.at(-1)?.trades ?? [];
  const open = catalog.trades.filter(({ id }) => brief.trades.includes(id) && !given.includes(id));
  const most = Math.min(brief.limit, asking!);
  // The seller refuses an offer under the last one.
  const least = rounds.at(-1)?.offer ?? 1;
  const hint = lowballBelow! > least ? `One under $${lowballBelow} is wasted.` : `Offer at least $${least}.`;
  const amount = Number(offer);
  const valid = Number.isInteger(amount) && amount >= least && amount <= most;

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (valid && !hand.busy) {
      void hand.offer(amount, added);
      setOffer('');
      setAdded([]);
    }
  };
  return (
    <form className="offer" onSubmit={submit}>
      <div>
        <label className="term-title" htmlFor="offer">Your offer</label>
        <div className="money">
          <span aria-hidden="true">$</span>
          <input
            id="offer" inputMode="numeric" autoComplete="off" value={offer} aria-describedby="offer-help"
            aria-invalid={offer !== '' && !valid} onChange={(event) => setOffer(event.target.value.trim())}
          />
        </div>
        <p id="offer-help" className={offer === '' || valid ? 'help' : 'help help-error'}>
          {offer === '' || valid
            ? `${roundsLeft} ${roundsLeft === 1 ? 'offer' : 'offers'} left. ${hint}`
            : `Enter whole dollars, from $${least} to $${most}.`}
        </p>
      </div>
      {open.length > 0 && (
        <fieldset className="trades">
          <legend className="term-title">Give up with this offer</legend>
          {open.map(({ id, name }) => (
            <label key={id}>
              <input
                type="checkbox" checked={added.includes(id)}
                onChange={({ target }) => setAdded((now) => (
                  target.checked ? [...now, id] : now.filter((other) => other !== id)
                ))}
              />
              {name}
            </label>
          ))}
        </fieldset>
      )}
      <div className="send">
        <button type="submit" className="primary" disabled={!valid || hand.busy}>Make the offer</button>
      </div>
    </form>
  );
}

export function HandTable({ hand, brief, catalog }: { hand: HandHaggle; brief: Brief; catalog: Catalog }) {
  const { asking, receipt, rounds, roundsLeft } = hand.negotiation;
  const last = rounds.at(-1);
  const offering = !receipt && asking !== null && roundsLeft! > 0 && last?.status !== 'accepted';
  const affordable = asking !== null && asking <= brief.limit;
  return (
    <div className="haggle">
      <div className="haggle-head">
        <h2>{brief.item.name}</h2>
        <p>{brief.seller.name} lists it at ${brief.item.list_price}. Your limit is ${brief.limit}.</p>
      </div>
      {receipt && <ReceiptCard receipt={receipt} player="you" seller={brief.seller.name} />}
      <div className="voice" aria-live="polite" aria-busy={hand.busy}>
        {hand.busy && <p className="working">The seller is thinking…</p>}
        {!hand.busy && !receipt && last && <p className="says">“{last.says}”</p>}
        {!receipt && asking !== null && !offering && !affordable && (
          <p>The last price is above your limit, so there is no deal.</p>
        )}
        {hand.failed && (
          <p className="help-error" role="alert">The seller did not take that. Try again, or start another haggle.</p>
        )}
      </div>
      {offering && <OfferForm hand={hand} brief={brief} catalog={catalog} />}
      <HaggleTable
        brief={brief} negotiation={hand.negotiation} trades={catalog.trades} columns={catalog.rounds + 1} player="you"
      />
      <div className="choices">
        {!receipt && affordable && (
          <button
            type="button" className={offering ? undefined : 'primary'} disabled={hand.busy}
            onClick={() => void hand.buy(asking)}
          >
            Buy it for ${asking}
          </button>
        )}
        <button type="button" onClick={hand.leave}>
          {receipt || !affordable ? 'Start another haggle' : 'Walk away'}
        </button>
      </div>
    </div>
  );
}
