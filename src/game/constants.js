export const SUITS = [
  { key: "spades", label: "Pique", symbol: "♠" },
  { key: "hearts", label: "Coeur", symbol: "♥" },
  { key: "diamonds", label: "Carreau", symbol: "♦" },
  { key: "clubs", label: "Trèfle", symbol: "♣" },
];

export const RANKS = ["7", "8", "9", "J", "Q", "K", "10", "A"];

export const TRUMP_ORDER = ["J", "9", "A", "10", "K", "Q", "8", "7"];
export const PLAIN_ORDER = ["A", "10", "K", "Q", "J", "9", "8", "7"];

export const TRUMP_POINTS = { J: 20, "9": 14, A: 11, "10": 10, K: 4, Q: 3, "8": 0, "7": 0 };
export const PLAIN_POINTS = { A: 11, "10": 10, K: 4, Q: 3, J: 2, "9": 0, "8": 0, "7": 0 };

export const PLAYER_LAYOUT = {
  0: { label: "Vous", seatClass: "seat-bottom", trickClass: "trick-bottom" },
  1: { label: "Bot droite", seatClass: "seat-right", trickClass: "trick-right" },
  2: { label: "Partenaire", seatClass: "seat-top", trickClass: "trick-top" },
  3: { label: "Bot gauche", seatClass: "seat-left", trickClass: "trick-left" },
};

export const BID_VALUES = [80, 90, 100, 110, 120, 130, 140, 150, 160];
