import pytest

from haggle_seller.catalog import ITEMS
from haggle_seller.engine import Haggle, HaggleError
from haggle_seller.store import HaggleStore


def haggle() -> Haggle:
    return Haggle.open(ITEMS["brass-lamp"])


def test_a_haggle_expires():
    now = [0.0]
    store = HaggleStore(ttl=10, clock=lambda: now[0])
    opened = haggle()
    store.add(opened)
    now[0] = 9.9
    with store.use(opened.id) as found:
        assert found is opened
    now[0] = 10
    with pytest.raises(HaggleError, match="expired"), store.use(opened.id):
        pass
    assert len(store) == 0


def test_a_full_store_drops_the_oldest():
    store = HaggleStore(limit=2)
    first, second, third = haggle(), haggle(), haggle()
    for opened in (first, second, third):
        store.add(opened)
    with pytest.raises(HaggleError), store.use(first.id):
        pass
    with store.use(third.id) as found:
        assert found is third


def test_a_refused_move_releases_the_store():
    store = HaggleStore()
    opened = haggle()
    store.add(opened)
    with pytest.raises(HaggleError), store.use(opened.id) as found:
        found.offer(0)
    with store.use(opened.id) as found:
        assert found.offer(100)
