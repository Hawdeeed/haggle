"""Limits how often one visitor may call the MCP server.

Visitors come through the web app, so the connecting address is the web app's own. The web app names
the visitor in a header, and the seller believes that header only beside the key the two share.
Anyone who calls the seller directly is counted by the address they connect from.
"""

import hmac
import ipaddress
import math
import threading
import time
from collections import OrderedDict
from collections.abc import Callable

from starlette.datastructures import Headers
from starlette.responses import JSONResponse
from starlette.types import ASGIApp, Receive, Scope, Send

VISITOR_HEADER = "x-haggle-visitor"
KEY_HEADER = "x-haggle-key"
WINDOW_SECONDS = 60.0
# One haggle takes about a dozen requests.
DEFAULT_LIMIT = 90
MAX_VISITORS = 20_000


class RateLimit:
    """Counts calls in fixed windows, each opened by a visitor's first call."""

    def __init__(
        self,
        limit: int = DEFAULT_LIMIT,
        window: float = WINDOW_SECONDS,
        capacity: int = MAX_VISITORS,
        clock: Callable[[], float] = time.monotonic,
    ) -> None:
        self._limit = limit
        self._window = window
        self._capacity = capacity
        self._clock = clock
        self._lock = threading.Lock()
        # Visitor to the end of their window and their calls in it, the oldest window first.
        self._windows: OrderedDict[str, tuple[float, int]] = OrderedDict()

    def wait(self, visitor: str) -> int:
        """Counts a call. Returns 0 when it may run, or the seconds to wait."""
        with self._lock:
            now = self._clock()
            while self._windows and next(iter(self._windows.values()))[0] <= now:
                self._windows.popitem(last=False)
            ends, calls = self._windows.get(visitor, (now + self._window, 0))
            if calls >= self._limit:
                return math.ceil(ends - now)
            if calls == 0 and len(self._windows) >= self._capacity:
                self._windows.popitem(last=False)
            self._windows[visitor] = (ends, calls + 1)
            return 0


def network_of(address: str) -> str:
    """The address, or for IPv6 its /64: one home holds a whole /64 of addresses."""
    try:
        parsed = ipaddress.ip_address(address.strip())
    except ValueError:
        return "unknown"
    if isinstance(parsed, ipaddress.IPv6Address):
        if parsed.ipv4_mapped:
            return str(parsed.ipv4_mapped)
        return str(ipaddress.ip_network((parsed, 64), strict=False))
    return str(parsed)


class RateLimitMiddleware:
    def __init__(self, app: ASGIApp, limit: RateLimit, key: str, path: str = "/mcp") -> None:
        self._app = app
        self._limit = limit
        self._key = key.encode()
        self._path = path

    async def __call__(self, scope: Scope, receive: Receive, send: Send) -> None:
        if scope["type"] == "http" and scope["path"].rstrip("/") == self._path:
            seconds = self._limit.wait(self._visitor(scope))
            if seconds:
                response = JSONResponse(
                    {"error": "Too many requests. Wait a moment, then try again."},
                    status_code=429,
                    headers={"retry-after": str(seconds)},
                )
                await response(scope, receive, send)
                return
        await self._app(scope, receive, send)

    def _visitor(self, scope: Scope) -> str:
        headers = Headers(scope=scope)
        key = headers.get(KEY_HEADER, "").encode()
        if self._key and hmac.compare_digest(key, self._key):
            return "visitor " + network_of(headers.get(VISITOR_HEADER, ""))
        client = scope.get("client")
        return "direct " + network_of(client[0] if client else "")
