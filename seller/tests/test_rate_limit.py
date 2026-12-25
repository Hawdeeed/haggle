from collections.abc import Iterator

import pytest
from starlette.testclient import TestClient

from haggle_seller.rate_limit import RateLimit, network_of
from haggle_seller.server import create_app

KEY = "shared-key"


def test_a_window_fills_then_opens_again():
    now = [0.0]
    limit = RateLimit(limit=2, window=60, clock=lambda: now[0])
    assert [limit.wait("a"), limit.wait("a")] == [0, 0]
    now[0] = 30.5
    assert limit.wait("a") == 30
    assert limit.wait("b") == 0
    now[0] = 60
    assert limit.wait("a") == 0


def test_the_counts_stay_within_their_capacity():
    limit = RateLimit(limit=1, capacity=2)
    for visitor in "abc":
        assert limit.wait(visitor) == 0
    assert limit.wait("c") > 0
    assert len(limit._windows) == 2


def test_addresses_are_read_as_networks():
    assert network_of("203.0.113.7") == "203.0.113.7"
    assert network_of("::ffff:203.0.113.7") == "203.0.113.7"
    assert network_of("2001:db8:1:2:3::4") == network_of("2001:db8:1:2:ffff::1")
    assert network_of("2001:db8:1:2::") != network_of("2001:db8:1:3::")
    assert network_of("nonsense") == "unknown"


@pytest.fixture
def client(monkeypatch: pytest.MonkeyPatch) -> Iterator[TestClient]:
    monkeypatch.setenv("HAGGLE_PROXY_KEY", KEY)
    monkeypatch.setenv("HAGGLE_RATE_LIMIT", "2")
    with TestClient(create_app(), base_url="http://127.0.0.1:8000") as test_client:
        yield test_client


def status(client: TestClient, visitor: str, key: str = KEY) -> int:
    headers = {
        "accept": "application/json, text/event-stream",
        "x-haggle-visitor": visitor,
        "x-haggle-key": key,
    }
    body = {"jsonrpc": "2.0", "id": 1, "method": "tools/list", "params": {}}
    return client.post("/mcp", json=body, headers=headers).status_code


def test_one_visitor_cannot_use_up_anothers_allowance(client):
    assert [status(client, "203.0.113.7") for _ in range(3)] == [200, 200, 429]
    assert status(client, "203.0.113.8") == 200


def test_a_visitor_named_without_the_key_is_not_believed(client):
    statuses = [status(client, f"203.0.113.{n}", key="guess") for n in range(3)]
    assert statuses == [200, 200, 429]


def test_a_refused_call_says_when_to_come_back_and_the_catalog_stays_open(client):
    for _ in range(3):
        response = client.post("/mcp", json={})
    assert response.status_code == 429
    assert 0 < int(response.headers["retry-after"]) <= 60
    assert client.get("/catalog").status_code == 200
