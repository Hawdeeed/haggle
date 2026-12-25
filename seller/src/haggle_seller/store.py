"""The open haggles, in this process's memory. A haggle is short and holds no personal data, so
losing them on a restart costs a visitor one new haggle. Several copies of the server would need a
shared store in place of this one.
"""

import threading
import time
from collections import OrderedDict
from collections.abc import Callable, Iterator
from contextlib import contextmanager

from .engine import Haggle, HaggleError

TTL_SECONDS = 30 * 60
MAX_HAGGLES = 5_000


class HaggleStore:
    def __init__(
        self,
        ttl: float = TTL_SECONDS,
        limit: int = MAX_HAGGLES,
        clock: Callable[[], float] = time.monotonic,
    ) -> None:
        self._ttl = ttl
        self._limit = limit
        self._clock = clock
        self._lock = threading.Lock()
        # Oldest first: a haggle keeps the place it opened in.
        self._open: OrderedDict[str, tuple[float, Haggle]] = OrderedDict()

    def add(self, haggle: Haggle) -> None:
        with self._lock:
            self._drop_expired()
            while len(self._open) >= self._limit:
                self._open.popitem(last=False)
            self._open[haggle.id] = (self._clock() + self._ttl, haggle)

    @contextmanager
    def use(self, haggle_id: str) -> Iterator[Haggle]:
        """Holds the haggle for one move, so two offers sent at once cannot share a round."""
        with self._lock:
            self._drop_expired()
            entry = self._open.get(haggle_id)
            if entry is None:
                raise HaggleError("This haggle expired or never existed. Open a new one.")
            yield entry[1]

    def __len__(self) -> int:
        return len(self._open)

    def _drop_expired(self) -> None:
        now = self._clock()
        while self._open:
            expires, _ = next(iter(self._open.values()))
            if expires > now:
                return
            self._open.popitem(last=False)
