"""The seller. Plain arithmetic decides every price: no model runs on this side, so no wording of an
offer can talk the shop below its lowest price.

A haggle has three rounds. The seller starts at the list price and, after each serious offer, moves
part of the way towards a lowest price drawn when the haggle opens. An offer nearer that price earns
a larger move, and how large depends on who is selling (sellers.py). A trade, such as slow delivery,
takes its saving off both the asking price and the lowest price.
"""

import math
import random
import secrets
from collections.abc import Iterable
from dataclasses import dataclass, field

from .catalog import TRADES, Item
from .sellers import SELLERS, Seller

ROUNDS = 3
# The seller keeps a little room in its last counteroffer, so only an offer can reach the floor.
MAX_PROGRESS = 0.95


class HaggleError(ValueError):
    """A move the rules do not allow. It uses no round, and its words are safe to show the buyer."""


@dataclass(frozen=True)
class Deal:
    order: str
    price: int
    list_price: int
    trades: tuple[str, ...]
    lowest: int
    # The share of the seller's bargaining room the buyer won, from 0 to 100.
    score: int


@dataclass
class Haggle:
    item: Item
    floor: int
    seller: Seller = SELLERS["steady"]
    id: str = field(default_factory=lambda: secrets.token_urlsafe(6))
    rounds_left: int = ROUNDS
    trades: list[str] = field(default_factory=list)
    last_offer: int = 0
    agreed: bool = False
    deal: Deal | None = None
    _progress: float = 0.0
    _saved: int = 0
    asking: int = 0

    def __post_init__(self) -> None:
        self.asking = self.item.list_price

    @classmethod
    def open(
        cls,
        item: Item,
        rng: random.Random | None = None,
        seller: Seller = SELLERS["steady"],
    ) -> "Haggle":
        share = (rng or random.SystemRandom()).uniform(*item.floor_range)
        return cls(item=item, floor=math.ceil(item.list_price * share), seller=seller)

    @property
    def lowest(self) -> int:
        """The lowest price with the trades made so far."""
        return self.floor - self._saved

    @property
    def lowball_below(self) -> int:
        """An offer under this price is a lowball."""
        return math.ceil(self.asking * self.seller.lowball_share)

    def offer(self, amount: int, trades: Iterable[str] = ()) -> str:
        """Answers an offer with `accepted`, `countered` or `lowball`."""
        new_trades = self._check(amount, trades)
        for trade in new_trades:
            self.trades.append(trade)
            self._saved += round(self.item.list_price * TRADES[trade].share)
        self.last_offer = amount
        self.rounds_left -= 1

        before = self._price_at(self._progress)
        if amount >= before:
            return self._agree(before)
        if amount < before * self.seller.lowball_share:
            self.asking = before
            return "lowball"

        closeness = min(1.0, amount / self.lowest)
        step = self.seller.base_step + self.seller.closeness_step * closeness
        self._progress = min(MAX_PROGRESS, self._progress + step)
        price = self._price_at(self._progress)
        if amount >= price:
            return self._agree(amount)
        self.asking = price
        return "countered"

    def accept(self, price: int) -> Deal:
        """Closes at the asking price. Asking again for the same price returns the same order."""
        if self.deal:
            if self.deal.price == price:
                return self.deal
            raise HaggleError(f"This haggle already closed at ${self.deal.price}.")
        if price != self.asking:
            raise HaggleError(f"The price on the table is ${self.asking}, not ${price}.")
        top = self.item.list_price - self._saved
        self.deal = Deal(
            order=f"HG-{secrets.token_hex(3).upper()}",
            price=price,
            list_price=self.item.list_price,
            trades=tuple(self.trades),
            lowest=self.lowest,
            score=round(100 * (top - price) / (top - self.lowest)),
        )
        return self.deal

    def _agree(self, price: int) -> str:
        self.asking = price
        self.agreed = True
        return "accepted"

    def _price_at(self, progress: float) -> int:
        room = self.item.list_price - self.floor
        price = self.item.list_price - self._saved - progress * room
        return max(self.lowest, math.ceil(price))

    def _check(self, amount: int, trades: Iterable[str]) -> list[str]:
        if self.deal:
            raise HaggleError("This haggle is closed.")
        if self.agreed:
            raise HaggleError(f"You already agreed on ${self.asking}. Accept it to close the deal.")
        if self.rounds_left == 0:
            raise HaggleError(f"No rounds are left. The final price is ${self.asking}.")
        if amount < 1:
            raise HaggleError("An offer is at least $1.")
        if amount < self.last_offer:
            raise HaggleError(f"An offer cannot go below your last one, ${self.last_offer}.")
        wanted = list(dict.fromkeys(trades))
        for trade in wanted:
            if trade not in TRADES:
                raise HaggleError(f"There is no trade named {trade!r}.")
        return [trade for trade in wanted if trade not in self.trades]
