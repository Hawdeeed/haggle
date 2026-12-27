"""The server as a page reaches it: JSON-RPC over HTTP."""

import json
from collections.abc import Iterator
from typing import Any, get_args

import pytest
from starlette.testclient import TestClient

from haggle_seller.catalog import ITEMS, TRADES
from haggle_seller.sellers import SELLERS
from haggle_seller.server import ItemId, SellerId, TradeId, create_app

HEADERS = {"accept": "application/json, text/event-stream"}


@pytest.fixture
def client() -> Iterator[TestClient]:
    with TestClient(create_app(), base_url="http://127.0.0.1:8000") as test_client:
        yield test_client


def rpc(client: TestClient, method: str, params: dict[str, Any], **headers: str):
    body = {"jsonrpc": "2.0", "id": 1, "method": method, "params": params}
    return client.post("/mcp", json=body, headers=HEADERS | headers)


def call(client: TestClient, tool: str, **arguments: Any) -> tuple[bool, str]:
    result = rpc(client, "tools/call", {"name": tool, "arguments": arguments}).json()["result"]
    return result.get("isError", False), result["content"][0]["text"]


def ok(client: TestClient, tool: str, **arguments: Any) -> dict[str, Any]:
    failed, text = call(client, tool, **arguments)
    assert not failed, text
    return json.loads(text)


def test_the_choices_in_the_schema_are_the_catalog():
    assert set(get_args(ItemId)) == set(ITEMS)
    assert set(get_args(TradeId)) == set(TRADES)
    assert set(get_args(SellerId)) == set(SELLERS)


def test_a_whole_haggle_ends_in_an_order(client):
    opened = ok(client, "open_haggle", item_id="kilim-rug", seller="steady")
    haggle = opened["haggle_id"]
    offered = ok(client, "make_offer", haggle_id=haggle, amount=250, trades=["slow_delivery"])
    assert offered["status"] == "countered"
    assert offered["asking_price"] < opened["asking_price"]
    bought = ok(client, "accept_deal", haggle_id=haggle, price=offered["asking_price"])
    assert bought["status"] == "bought"
    assert bought["saved"] == 420 - offered["asking_price"]
    assert bought["seller_lowest"] <= bought["price"]


def test_nothing_before_the_order_reveals_the_lowest_price(client):
    opened = ok(client, "open_haggle", item_id="chess-set", seller="steady")
    offered = ok(client, "make_offer", haggle_id=opened["haggle_id"], amount=120)
    catalog = client.get("/catalog").text
    for text in (json.dumps(opened), json.dumps(offered), catalog):
        assert "lowest" not in text
        assert "floor" not in text


def test_a_refused_move_is_a_tool_error_with_its_reason(client):
    opened = ok(client, "open_haggle", item_id="brass-lamp", seller="steady")
    ok(client, "make_offer", haggle_id=opened["haggle_id"], amount=80)
    failed, text = call(client, "make_offer", haggle_id=opened["haggle_id"], amount=70)
    assert failed
    assert "cannot go below your last one, $80" in text


def test_only_the_purchase_is_marked_as_destructive(client):
    tools = rpc(client, "tools/list", {}).json()["result"]["tools"]
    marked = {tool["name"]: tool["annotations"]["destructiveHint"] for tool in tools}
    assert marked == {"open_haggle": False, "make_offer": False, "accept_deal": True}


def test_no_tool_takes_free_text_from_the_model(client):
    for tool in rpc(client, "tools/list", {}).json()["result"]["tools"]:
        for name, schema in tool["inputSchema"]["properties"].items():
            if schema.get("type") == "string":
                assert name == "haggle_id" or "enum" in schema


def test_another_origin_is_refused(client):
    assert rpc(client, "tools/list", {}, origin="https://evil.example").status_code == 403
    assert rpc(client, "tools/list", {}, origin="http://localhost:3000").status_code == 200
