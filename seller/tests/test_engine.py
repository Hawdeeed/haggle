import random

import pytest

from haggle_seller.catalog import ITEMS, TRADES
from haggle_seller.engine import ROUNDS, Haggle, HaggleError
from haggle_seller.sellers import SELLERS

RUG = ITEMS["kilim-rug"]


def rug(floor: int = 280) -> Haggle:
    return Haggle(item=RUG, floor=floor)


def test_a_haggle_opens_at_the_list_price_with_a_floor_in_range():
    for seed in range(200):
        haggle = Haggle.open(RUG, random.Random(seed))
        assert haggle.asking == 420
        assert 0.62 * 420 <= haggle.floor <= 0.74 * 420 + 1


def test_an_offer_nearer_the_floor_earns_a_larger_move():
    timid, serious = rug(), rug()
    assert timid.offer(215) == "countered"
    assert serious.offer(275) == "countered"
    assert serious.asking < timid.asking < 420


def test_a_lowball_uses_a_round_and_moves_nothing():
    haggle = rug()
    assert haggle.offer(100) == "lowball"
    assert (haggle.asking, haggle.rounds_left) == (420, ROUNDS - 1)


def test_an_offer_above_the_asking_price_pays_the_asking_price():
    haggle = rug()
    assert haggle.offer(900) == "accepted"
    assert haggle.asking == 420


def test_a_trade_lowers_the_price_once():
    plain, traded = rug(), rug()
    plain.offer(250)
    traded.offer(250, ["open_box", "open_box"])
    assert plain.asking - traded.asking >= round(420 * TRADES["open_box"].share)
    before = traded.lowest
    traded.offer(255, ["open_box"])
    assert traded.lowest == before


def test_refused_moves_use_no_round():
    haggle = rug()
    haggle.offer(250)
    for amount, trades in ((249, []), (0, []), (260, ["free_gift"])):
        with pytest.raises(HaggleError):
            haggle.offer(amount, trades)
    assert (haggle.rounds_left, haggle.last_offer, haggle.trades) == (ROUNDS - 1, 250, [])


def test_the_last_price_stands_once_the_rounds_are_used():
    haggle = rug()
    for amount in (220, 230, 240):
        haggle.offer(amount)
    with pytest.raises(HaggleError, match="No rounds"):
        haggle.offer(260)
    assert haggle.accept(haggle.asking).price == haggle.asking


def test_accept_takes_only_the_price_on_the_table_and_is_idempotent():
    haggle = rug()
    haggle.offer(250)
    with pytest.raises(HaggleError, match="on the table"):
        haggle.accept(haggle.asking - 1)
    deal = haggle.accept(haggle.asking)
    assert haggle.accept(deal.price) is deal
    with pytest.raises(HaggleError, match="already closed"):
        haggle.accept(deal.price + 1)
    with pytest.raises(HaggleError, match="closed"):
        haggle.offer(deal.price)


def test_an_agreed_price_takes_no_new_offer():
    haggle = rug()
    haggle.offer(420)
    with pytest.raises(HaggleError, match="already agreed"):
        haggle.offer(420)


def test_no_play_beats_the_floor_and_the_asking_price_never_rises():
    rng = random.Random(7)
    for _ in range(20_000):
        item = rng.choice(list(ITEMS.values()))
        haggle = Haggle.open(item, rng, rng.choice(list(SELLERS.values())))
        asking = haggle.asking
        while haggle.rounds_left and not haggle.agreed:
            low = max(1, haggle.last_offer)
            trades = [trade for trade in TRADES if rng.random() < 0.3]
            haggle.offer(rng.randint(low, max(low, item.list_price)), trades)
            assert haggle.lowest <= haggle.asking <= asking
            asking = haggle.asking
        deal = haggle.accept(haggle.asking)
        assert deal.lowest > 0
        assert 0 <= deal.score <= 100


def asking_after(seller: str, amount: int) -> int:
    haggle = Haggle(item=RUG, floor=280, seller=SELLERS[seller])
    haggle.offer(amount)
    return haggle.asking


def test_the_sellers_answer_the_same_offer_differently():
    assert asking_after("stubborn", 279) > asking_after("steady", 279)
    # The charmer gives less than the regular for a timid offer, and more for a serious one.
    assert asking_after("charmer", 170) > asking_after("steady", 211)
    assert asking_after("charmer", 279) < asking_after("steady", 279)


def test_each_seller_has_its_own_lowball():
    hurried = Haggle(item=RUG, floor=280, seller=SELLERS["closing"])
    assert hurried.offer(hurried.lowball_below - 1) == "lowball"
    assert hurried.offer(hurried.lowball_below) == "countered"
    assert Haggle(item=RUG, floor=280).offer(hurried.lowball_below - 1) == "countered"


def test_every_seller_has_words_for_every_answer():
    for seller in SELLERS.values():
        assert set(seller.says) == {"accepted", "lowball", "countered", "final"}
