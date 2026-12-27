"""The MCP server the buyer's AI bargains through, and the catalog the page lists.

The tools take numbers and fixed choices, never free text. The shop therefore has no field in which
a buyer's AI could reveal the buyer's budget by accident, and no words that could talk it round.
"""

import os
from typing import Annotated, Any, Literal

from mcp.server.mcpserver import MCPServer
from mcp.server.mcpserver.exceptions import ToolError
from mcp.server.transport_security import TransportSecuritySettings
from mcp.types import ToolAnnotations
from pydantic import Field
from starlette.applications import Starlette
from starlette.requests import Request
from starlette.responses import JSONResponse, Response

from .catalog import ITEMS, TRADES
from .engine import ROUNDS, Haggle, HaggleError
from .rate_limit import DEFAULT_LIMIT, RateLimit, RateLimitMiddleware
from .sellers import SELLERS
from .store import HaggleStore

# A call to any tool here is far below 16 KB.
MAX_BODY_BYTES = 16_384

ItemId = Literal[
    "kilim-rug", "film-camera", "record-player", "brass-lamp", "chess-set", "leather-satchel"
]
TradeId = Literal["slow_delivery", "open_box", "no_returns"]
SellerId = Literal["steady", "stubborn", "charmer", "closing"]
HaggleId = Annotated[str, Field(max_length=32, description="The haggle_id open_haggle returned.")]


def _table(haggle: Haggle) -> dict[str, Any]:
    return {
        "haggle_id": haggle.id,
        "item": haggle.item.name,
        "seller": haggle.seller.id,
        "list_price": haggle.item.list_price,
        "asking_price": haggle.asking,
        "lowball_below": haggle.lowball_below,
        "rounds_left": 0 if haggle.agreed else haggle.rounds_left,
        "trades": list(haggle.trades),
    }


def create_server(store: HaggleStore | None = None) -> MCPServer:
    haggles = store or HaggleStore()
    server = MCPServer("haggle-seller", version="0.1.0", log_level="WARNING")

    @server.tool(
        title="Open a haggle",
        annotations=ToolAnnotations(
            read_only_hint=False, destructive_hint=False, open_world_hint=False
        ),
        structured_output=False,
    )
    def open_haggle(item_id: ItemId, seller: SellerId) -> dict[str, Any]:
        """Start bargaining for one item with one seller. Returns the haggle_id, the asking
        price and the number of offers you may make. It commits the buyer to nothing."""
        haggle = Haggle.open(ITEMS[item_id], seller=SELLERS[seller])
        haggles.add(haggle)
        return _table(haggle)

    @server.tool(
        title="Make an offer",
        annotations=ToolAnnotations(
            read_only_hint=False, destructive_hint=False, open_world_hint=False
        ),
        structured_output=False,
    )
    def make_offer(
        haggle_id: HaggleId,
        amount: Annotated[int, Field(ge=1, le=100_000, description="Whole dollars.")],
        trades: Annotated[
            list[TradeId],
            Field(max_length=3, description="What the buyer gives up for a lower price."),
        ] = [],  # noqa: B006 - pydantic copies it for each call
    ) -> dict[str, Any]:
        """Offer a price. Each offer uses one round, and an offer cannot go below the last one. The
        seller answers accepted, countered or lowball with a new asking_price. An offer under
        lowball_below uses a round and moves nothing. A trade lowers the price
        and cannot be taken back. An accepted offer still needs accept_deal to buy."""
        try:
            with haggles.use(haggle_id) as haggle:
                status = haggle.offer(amount, trades)
                last = status != "accepted" and haggle.rounds_left == 0
                return {
                    "status": status,
                    "your_offer": amount,
                    **_table(haggle),
                    "seller_says": haggle.seller.says["final" if last else status],
                }
        except HaggleError as error:
            raise ToolError(str(error)) from error

    @server.tool(
        title="Buy at this price",
        annotations=ToolAnnotations(
            read_only_hint=False,
            destructive_hint=True,
            idempotent_hint=True,
            open_world_hint=False,
        ),
        structured_output=False,
    )
    def accept_deal(
        haggle_id: HaggleId,
        price: Annotated[int, Field(ge=1, description="The current asking_price, exactly.")],
    ) -> dict[str, Any]:
        """Buy the item at the current asking price. The buyer confirms this themselves before it
        runs. Returns the order and a score: the share of the seller's room the buyer won."""
        try:
            with haggles.use(haggle_id) as haggle:
                deal = haggle.accept(price)
                item = haggle.item.name
        except HaggleError as error:
            raise ToolError(str(error)) from error
        return {
            "status": "bought",
            "order": deal.order,
            "item": item,
            "price": deal.price,
            "list_price": deal.list_price,
            "saved": deal.list_price - deal.price,
            "trades": list(deal.trades),
            "seller_lowest": deal.lowest,
            "score": deal.score,
        }

    @server.custom_route("/catalog", methods=["GET"])
    async def catalog(_: Request) -> Response:
        return JSONResponse(
            {
                "rounds": ROUNDS,
                "sellers": [seller.public() for seller in SELLERS.values()],
                "items": [item.public() for item in ITEMS.values()],
                "trades": [
                    {"id": trade.id, "name": trade.name, "percent": round(trade.share * 100)}
                    for trade in TRADES.values()
                ],
            }
        )

    @server.custom_route("/healthz", methods=["GET"])
    async def healthz(_: Request) -> Response:
        return JSONResponse({"ok": True})

    return server


def _list(name: str, default: str) -> list[str]:
    return [value.strip() for value in os.environ.get(name, default).split(",") if value.strip()]


def create_app(store: HaggleStore | None = None) -> Starlette:
    """The ASGI app. The page reaches it through the web app's own origin, so it needs no CORS."""
    app = create_server(store).streamable_http_app(
        json_response=True,
        stateless_http=True,
        max_request_body_size=MAX_BODY_BYTES,
        transport_security=TransportSecuritySettings(
            allowed_hosts=_list("HAGGLE_HOSTS", "127.0.0.1:8000,localhost:8000"),
            allowed_origins=_list("HAGGLE_ORIGINS", "http://localhost:3000,http://127.0.0.1:3000"),
        ),
    )
    app.add_middleware(
        RateLimitMiddleware,
        limit=RateLimit(int(os.environ.get("HAGGLE_RATE_LIMIT", DEFAULT_LIMIT))),
        key=os.environ.get("HAGGLE_PROXY_KEY", ""),
    )
    return app
