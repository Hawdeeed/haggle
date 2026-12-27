"""Who is behind the stall. A seller changes the pace of a haggle, never the lowest price."""

from dataclasses import dataclass


@dataclass(frozen=True)
class Seller:
    id: str
    name: str
    blurb: str
    # The share of the bargaining room a serious offer wins, and what an offer near the lowest price
    # adds to it.
    base_step: float
    closeness_step: float
    # An offer under this share of the asking price is a lowball: it uses a round and moves nothing.
    lowball_share: float
    # What the seller says to each answer.
    says: dict[str, str]

    def public(self) -> dict[str, str]:
        return {"id": self.id, "name": self.name, "blurb": self.blurb}


SELLERS: dict[str, Seller] = {
    seller.id: seller
    for seller in (
        Seller(
            "steady",
            "The regular",
            "Takes a fair step for a fair offer.",
            0.20,
            0.15,
            0.5,
            {
                "accepted": "Done. You have a deal at that price.",
                "lowball": "I cannot take that seriously. My price stays where it is.",
                "countered": "You are getting closer. Here is what I can do.",
                "final": "That is my last price. Take it or leave it.",
            },
        ),
        Seller(
            "stubborn",
            "The stonewall",
            "Gives ground slowly, whatever you say.",
            0.10,
            0.14,
            0.5,
            {
                "accepted": "Fine. Take it before I change my mind.",
                "lowball": "No.",
                "countered": "I can move a little. Only a little.",
                "final": "I told you. That is the price.",
            },
        ),
        Seller(
            "charmer",
            "The charmer",
            "Rewards a serious offer, and gives little for a timid one.",
            0.05,
            0.32,
            0.4,
            {
                "accepted": "For you, my friend, yes.",
                "lowball": "You are joking, and it is a good joke. The price stays.",
                "countered": "Now we are talking. Look what I can do for you.",
                "final": "I have given you everything I have. This is it.",
            },
        ),
        Seller(
            "closing",
            "Closing time",
            "In a hurry to go home. Moves fast, but has no patience for a low offer.",
            0.28,
            0.08,
            0.65,
            {
                "accepted": "Sold. I can lock up now.",
                "lowball": "I have no time for that. Same price.",
                "countered": "Quick, then. This much.",
                "final": "The shutters are coming down. Last price.",
            },
        ),
    )
}
