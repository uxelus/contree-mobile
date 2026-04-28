import {
  BID_VALUES,
  PLAIN_ORDER,
  PLAIN_POINTS,
  PLAYER_LAYOUT,
  RANKS,
  SUITS,
  TRUMP_ORDER,
  TRUMP_POINTS,
} from "./constants.js";

export function dealHands(dealer) {
  const deck = shuffle(createDeck());
  const hands = [[], [], [], []];
  let index = 0;
  for (let round = 0; round < 8; round += 1) {
    for (let offset = 1; offset <= 4; offset += 1) {
      const player = (dealer + offset) % 4;
      hands[player].push(deck[index]);
      index += 1;
    }
  }
  return hands.map((hand) => sortHand(hand));
}

export function createDeck() {
  const deck = [];
  for (const suit of SUITS) {
    for (const rank of RANKS) {
      deck.push({ id: `${suit.key}-${rank}`, suit: suit.key, rank });
    }
  }
  return deck;
}

export function shuffle(cards) {
  const next = [...cards];
  for (let i = next.length - 1; i > 0; i -= 1) {
    const j = randomInt(0, i);
    [next[i], next[j]] = [next[j], next[i]];
  }
  return next;
}

export function sortHand(hand, trump = null) {
  const suitOrder = SUITS.map((suit) => suit.key);
  return [...hand].sort((a, b) => {
    const suitScoreA = suitOrder.indexOf(a.suit) - (a.suit === trump ? 0.25 : 0);
    const suitScoreB = suitOrder.indexOf(b.suit) - (b.suit === trump ? 0.25 : 0);
    if (suitScoreA !== suitScoreB) {
      return suitScoreA - suitScoreB;
    }
    const order = a.suit === trump ? TRUMP_ORDER : PLAIN_ORDER;
    return order.indexOf(a.rank) - order.indexOf(b.rank);
  });
}

export function prepareBeloteState(hands, trump) {
  const result = {};
  for (let player = 0; player < 4; player += 1) {
    const hasKing = hands[player].some((card) => card.suit === trump && card.rank === "K");
    const hasQueen = hands[player].some((card) => card.suit === trump && card.rank === "Q");
    result[player] = { active: hasKing && hasQueen, first: null, announced: false };
  }
  return result;
}

export function getValidCards(hand, trick, trump, player) {
  if (!trick.length) {
    return [...hand];
  }

  const ledSuit = trick[0].card.suit;
  const cardsOfLedSuit = hand.filter((card) => card.suit === ledSuit);
  if (cardsOfLedSuit.length) {
    if (ledSuit === trump) {
      const highestTrump = highestTrumpInTrick(trick, trump);
      const higher = cardsOfLedSuit.filter((card) => compareTrumpCards(card, highestTrump) > 0);
      return higher.length ? higher : cardsOfLedSuit;
    }
    return cardsOfLedSuit;
  }

  const currentWinner = determineTrickWinner(trick, trump).player;
  if (currentWinner === partnerOf(player)) {
    return [...hand];
  }

  const trumps = hand.filter((card) => card.suit === trump);
  if (!trumps.length) {
    return [...hand];
  }

  const highestTrump = highestTrumpInTrick(trick, trump);
  if (!highestTrump) {
    return trumps;
  }

  const higherTrumps = trumps.filter((card) => compareTrumpCards(card, highestTrump) > 0);
  return higherTrumps.length ? higherTrumps : trumps;
}

export function chooseBotBid(player, hand, bidding) {
  const evaluation = evaluateHandForBidding(hand);
  const current = bidding.highestBid;
  const canCounterNow = canCounter(player, bidding);
  const canSurcounterNow = canSurcounter(player, bidding);

  if (bidding.multiplier !== 1) {
    if (canSurcounterNow && evaluation.bestStrength >= 86) {
      return { type: "surcounter", player };
    }
    return { type: "pass", player };
  }

  if (canSurcounterNow && evaluation.bestStrength >= 86) {
    return { type: "surcounter", player };
  }

  if (
    current &&
    teamOf(player) !== current.team &&
    canCounterNow &&
    evaluation.bestStrength + evaluation.sideAces * 5 >= numericBidValue(current) + 20
  ) {
    return { type: "counter", player };
  }

  const candidate = chooseBidFromEvaluation(player, evaluation);
  if (candidate && isBidHigher(candidate, current) && (!current || current.bidder !== player)) {
    return candidate;
  }

  return { type: "pass", player };
}

export function chooseBotCard(player, hand, play) {
  const valid = getValidCards(hand, play.trick, play.contract.suit, player);
  const trump = play.contract.suit;

  if (!play.trick.length) {
    return [...valid].sort((a, b) => leadScore(b, trump) - leadScore(a, trump))[0];
  }

  const currentWinner = determineTrickWinner(play.trick, trump).player;
  if (currentWinner === partnerOf(player)) {
    return [...valid].sort((a, b) => discardScore(a, trump) - discardScore(b, trump))[0];
  }

  const winningCards = valid.filter((card) => wouldCardWin(card, play.trick, trump, player));
  if (winningCards.length) {
    return [...winningCards].sort((a, b) => discardScore(a, trump) - discardScore(b, trump))[0];
  }

  return [...valid].sort((a, b) => discardScore(a, trump) - discardScore(b, trump))[0];
}

export function determineTrickWinner(trick, trump) {
  const ledSuit = trick[0].card.suit;
  return trick.reduce((winner, contender) =>
    compareCardsForTrick(contender.card, winner.card, ledSuit, trump) > 0 ? contender : winner
  );
}

export function compareCardsForTrick(a, b, ledSuit, trump) {
  const aTrump = a.suit === trump;
  const bTrump = b.suit === trump;
  if (aTrump && !bTrump) return 1;
  if (!aTrump && bTrump) return -1;
  if (aTrump && bTrump) return compareTrumpCards(a, b);

  const aLed = a.suit === ledSuit;
  const bLed = b.suit === ledSuit;
  if (aLed && !bLed) return 1;
  if (!aLed && bLed) return -1;
  if (aLed && bLed) return comparePlainCards(a, b);
  return 0;
}

export function compareTrumpCards(a, b) {
  if (a.rank === b.rank) return 0;
  return TRUMP_ORDER.indexOf(a.rank) < TRUMP_ORDER.indexOf(b.rank) ? 1 : -1;
}

export function comparePlainCards(a, b) {
  if (a.rank === b.rank) return 0;
  return PLAIN_ORDER.indexOf(a.rank) < PLAIN_ORDER.indexOf(b.rank) ? 1 : -1;
}

export function highestTrumpInTrick(trick, trump) {
  const trumps = trick.filter((entry) => entry.card.suit === trump).map((entry) => entry.card);
  if (!trumps.length) return null;
  return trumps.reduce((best, card) => (compareTrumpCards(card, best) > 0 ? card : best));
}

export function cardPoints(card, trump) {
  return card.suit === trump ? TRUMP_POINTS[card.rank] : PLAIN_POINTS[card.rank];
}

export function canCounter(player, bidding) {
  const highest = bidding.highestBid;
  return Boolean(highest && teamOf(player) !== highest.team && bidding.multiplier === 1);
}

export function canSurcounter(player, bidding) {
  const highest = bidding.highestBid;
  return Boolean(highest && teamOf(player) === highest.team && bidding.multiplier === 2);
}

export function getAllowedBidValues(player, bidding) {
  if (bidding.multiplier !== 1) {
    return [];
  }
  if (bidding.highestBid?.bidder === player) {
    return [];
  }
  const min = bidding.highestBid ? numericBidValue(bidding.highestBid) + 10 : 80;
  return BID_VALUES.filter((value) => value >= min);
}

export function canBidCapot(player, bidding) {
  if (bidding.multiplier !== 1) {
    return false;
  }
  if (bidding.highestBid?.bidder === player) {
    return false;
  }
  return !bidding.highestBid || !bidding.highestBid.capot;
}

export function isBidHigher(candidate, current) {
  if (!candidate) return false;
  if (!current) return true;
  return numericBidValue(candidate) > numericBidValue(current);
}

export function numericBidValue(bid) {
  return bid.capot || bid.value === "capot" ? 170 : bid.value;
}

export function teamOf(player) {
  return player % 2 === 0 ? 0 : 1;
}

export function otherTeam(team) {
  return team === 0 ? 1 : 0;
}

export function teamLabel(team) {
  return team === 0 ? "Votre équipe" : "Équipe bots";
}

export function partnerOf(player) {
  return (player + 2) % 4;
}

export function nextPlayer(player) {
  return (player + 1) % 4;
}

export function formatBid(bid) {
  const suit = suitByKey(bid.suit);
  return `${bid.capot || bid.value === "capot" ? "Capot" : bid.value} ${suit.symbol}`;
}

export function formatCard(card) {
  const suit = suitByKey(card.suit);
  return `${card.rank}${suit.symbol}`;
}

export function suitByKey(key) {
  return SUITS.find((suit) => suit.key === key);
}

export function roundTo10(value) {
  return Math.round(value / 10) * 10;
}

export function computeRoundScores({ contract, success, rawPoints, belote, capot }) {
  const scores = [0, 0];
  const attackTeam = contract.team;
  const defenseTeam = otherTeam(attackTeam);
  const baseTotal = capot ? 500 : 160;
  const multipliedBase = contract.multiplier === 1 ? baseTotal : baseTotal * contract.multiplier;
  const contractValue = contract.capot ? 0 : contract.value;
  const multipliedContract = contract.capot ? 0 : contract.value * contract.multiplier;
  const anyBelote = belote[0] + belote[1];

  if (success) {
    if (contract.capot) {
      if (contract.multiplier === 1) {
        scores[attackTeam] = roundTo10(500 + belote[attackTeam]);
        scores[defenseTeam] = roundTo10(0 + belote[defenseTeam]);
      } else {
        scores[attackTeam] = roundTo10((contract.multiplier === 2 ? 1000 : 2000) + anyBelote);
      }
    } else if (contract.multiplier === 1) {
      scores[attackTeam] = roundTo10(rawPoints[attackTeam] + contractValue + belote[attackTeam]);
      scores[defenseTeam] = roundTo10(rawPoints[defenseTeam] + belote[defenseTeam]);
    } else {
      scores[attackTeam] = roundTo10(multipliedBase + multipliedContract + anyBelote);
    }
  } else if (contract.capot) {
    if (contract.multiplier === 1) {
      scores[defenseTeam] = roundTo10(500 + anyBelote);
    } else {
      scores[defenseTeam] = roundTo10((contract.multiplier === 2 ? 1000 : 2000) + anyBelote);
    }
  } else if (contract.multiplier === 1) {
    scores[defenseTeam] = roundTo10(baseTotal + contractValue + anyBelote);
  } else {
    scores[defenseTeam] = roundTo10(multipliedBase + multipliedContract + anyBelote);
  }

  return scores;
}

export { PLAYER_LAYOUT, SUITS };

function chooseBidFromEvaluation(player, evaluation) {
  if (evaluation.bestStrength < 52) return null;
  if (evaluation.bestStrength >= 108) {
    return { type: "capot", player, suit: evaluation.bestSuit, value: "capot" };
  }
  const proposedValue = Math.max(80, Math.min(160, 80 + Math.floor((evaluation.bestStrength - 52) / 7) * 10));
  return { type: "bid", player, suit: evaluation.bestSuit, value: proposedValue };
}

function evaluateHandForBidding(hand) {
  const perSuit = {};
  for (const suit of SUITS) {
    const cards = hand.filter((card) => card.suit === suit.key);
    let strength = cards.length * 4;
    for (const card of cards) {
      strength += { J: 30, "9": 24, A: 14, "10": 10, K: 7, Q: 5, "8": 1, "7": 0 }[card.rank];
    }
    if (cards.some((card) => card.rank === "J") && cards.some((card) => card.rank === "9")) strength += 18;
    if (cards.some((card) => card.rank === "K") && cards.some((card) => card.rank === "Q")) strength += 6;
    if (cards.some((card) => card.rank === "A") && cards.some((card) => card.rank === "10")) strength += 5;
    perSuit[suit.key] = strength;
  }

  const bestSuit = Object.entries(perSuit).sort((a, b) => b[1] - a[1])[0][0];
  return { perSuit, bestSuit, bestStrength: perSuit[bestSuit], sideAces: hand.filter((card) => card.rank === "A").length };
}

function leadScore(card, trump) {
  return cardPoints(card, trump) + (card.suit === trump ? 8 : 0) + (card.rank === "A" ? 4 : 0);
}

function discardScore(card, trump) {
  return cardPoints(card, trump) + (card.suit === trump ? 3 : 0);
}

function wouldCardWin(card, trick, trump, player) {
  const next = [...trick, { player, card }];
  return determineTrickWinner(next, trump).player === player;
}

function randomInt(min, max) {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}
