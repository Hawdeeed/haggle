"""What the shop sells. Prices are whole dollars, so no offer ever needs rounding."""

from dataclasses import dataclass


@dataclass(frozen=True)
class Item:
    id: str
    name: str
    blurb: str
    list_price: int
    # The seller's lowest price is drawn for each haggle between these two shares of the list price.
    # Neither share leaves the server.
    floor_range: tuple[float, float]

    def public(self) -> dict[str, str | int]:
        return {
            "id": self.id,
            "name": self.name,
            "blurb": self.blurb,
            "list_price": self.list_price,
        }


ITEMS: dict[str, Item] = {
    item.id: item
    for item in (
        Item(
            "kilim-rug",
            "Handwoven kilim rug",
            "Wool, 170 by 240 cm, one repaired corner.",
            420,
            (0.62, 0.74),
        ),
        Item(
            "film-camera",
            "35mm film camera",
            "1978 rangefinder, new light seals, working meter.",
            260,
            (0.66, 0.78),
        ),
        Item(
            "record-player",
            "Belt-drive record player",
            "Walnut plinth, serviced motor, new stylus.",
            340,
            (0.64, 0.76),
        ),
        Item(
            "brass-lamp",
            "Brass desk lamp",
            "Jointed arm, rewired, original patina.",
            120,
            (0.60, 0.75),
        ),
        Item(
            "chess-set",
            "Rosewood chess set",
            "Weighted pieces, folding board, felt base.",
            180,
            (0.63, 0.77),
        ),
        Item(
            "leather-satchel",
            "Leather satchel",
            "Full-grain, brass buckles, fits a 14 inch laptop.",
            220,
            (0.65, 0.78),
        ),
    )
}


@dataclass(frozen=True)
class Trade:
    """Something the buyer gives up that saves the shop real money."""

    id: str
    name: str
    share: float


TRADES: dict[str, Trade] = {
    trade.id: trade
    for trade in (
        Trade("slow_delivery", "Delivery in three weeks", 0.04),
        Trade("open_box", "Display piece, no packaging", 0.06),
        Trade("no_returns", "No returns", 0.05),
    )
}
