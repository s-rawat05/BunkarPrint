"""Piece IDs: ``BP-`` + 6 Crockford base32 characters (30 bits, no I/L/O/U)."""

import secrets

CROCKFORD = "0123456789ABCDEFGHJKMNPQRSTVWXYZ"


def new_piece_id() -> str:
    return "BP-" + "".join(secrets.choice(CROCKFORD) for _ in range(6))
