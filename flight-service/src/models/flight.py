from dataclasses import dataclass


@dataclass
class Flight:
    id: int
    origin: str
    destination: str
    seats_total: int
    seats_available: int
