"""Runs the seller: `python -m haggle_seller`. HOST and PORT choose the address."""

import os

import uvicorn

from .server import create_app

if __name__ == "__main__":
    uvicorn.run(
        create_app(),
        host=os.environ.get("HOST", "127.0.0.1"),
        port=int(os.environ.get("PORT", "8000")),
        # One process holds the open haggles (store.py).
        workers=1,
    )
