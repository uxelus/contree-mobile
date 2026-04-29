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
  const partnerBid = current && teamOf(player) === current.team ? current : null;

  if (bidding.multiplier !== 1) {
    if (canSurcounterNow && evaluation.bestStrength >= 112) {
      return { type: "surcounter", player };
    }
    return { type: "pass", player };
  }

  if (canSurcounterNow && evaluation.bestStrength >= 112) {
    return { type: "surcounter", player };
  }

  if (
    current &&
    teamOf(player) !== current.team &&
    canCounterNow &&
    shouldCounterContract(evaluation, current)
  ) {
    return { type: "counter", player };
  }

  const candidate = chooseBidFromEvaluation(player, evaluation, current);
  if (!candidate) {
    return { type: "pass", player };
  }

  if (
    partnerBid &&
    candidate.suit !== partnerBid.suit &&
    numericBidValue(candidate) <= numericBidValue(partnerBid) + 10
  ) {
    return { type: "pass", player };
  }

  if (candidate && isBidHigher(candidate, current) && (!current || current.bidder !== player)) {
    return candidate;
  }

  return { type: "pass", player };
}

export function chooseBotCard(player, hand, play) {
  const valid = getValidCards(hand, play.trick, play.contract.suit, player);
  const trump = play.contract.suit;
  const context = buildPlayContext(play, hand);

  if (!play.trick.length) {
    return [...valid].sort((a, b) => leadScore(b, trump, hand, play, player, context) - leadScore(a, trump, hand, play, player, context))[0];
  }

  const currentWinner = determineTrickWinner(play.trick, trump).player;
  if (currentWinner === partnerOf(player)) {
    return [...valid].sort((a, b) => discardScore(a, trump, hand, play, context) - discardScore(b, trump, hand, play, context))[0];
  }

  const winningCards = valid.filter((card) => wouldCardWin(card, play.trick, trump, player));
  if (winningCards.length) {
    return [...winningCards].sort((a, b) => winningCost(a, trump, hand, play, context) - winningCost(b, trump, hand, play, context))[0];
  }

  return [...valid].sort((a, b) => discardScore(a, trump, hand, play, context) - discardScore(b, trump, hand, play, context))[0];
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

function chooseBidFromEvaluation(player, evaluation, current) {
  const profile = evaluation.suits[evaluation.bestSuit];
  if (evaluation.bestStrength < 60) return null;
  if (
    evaluation.bestStrength >= 136 &&
    profile.length >= 6 &&
    profile.controlCount >= 4 &&
    evaluation.sideAces >= 2
  ) {
    return { type: "capot", player, suit: evaluation.bestSuit, value: "capot" };
  }
  const bidLadder = [
    { threshold: 126, value: 160 },
    { threshold: 116, value: 150 },
    { threshold: 107, value: 140 },
    { threshold: 98, value: 130 },
    { threshold: 89, value: 120 },
    { threshold: 80, value: 110 },
    { threshold: 72, value: 100 },
    { threshold: 63, value: 90 },
    { threshold: 60, value: 80 },
  ];
  const rung = bidLadder.find((entry) => evaluation.bestStrength >= entry.threshold);
  if (!rung) return null;
  if (!current) {
    return { type: "bid", player, suit: evaluation.bestSuit, value: rung.value };
  }

  let proposedValue = numericBidValue(current) + 10;
  if (proposedValue > 160) return null;
  if (evaluation.bestStrength < thresholdForBid(proposedValue)) return null;

  while (
    proposedValue + 10 <= 160 &&
    proposedValue + 10 <= rung.value &&
    evaluation.bestStrength >= thresholdForBid(proposedValue + 10) + 8
  ) {
    proposedValue += 10;
  }

  return { type: "bid", player, suit: evaluation.bestSuit, value: proposedValue };
}

function evaluateHandForBidding(hand) {
  const suits = {};
  let sideAces = 0;
  let sideTens = 0;
  let voidCount = 0;
  let singletonCount = 0;

  for (const suit of SUITS) {
    const cards = hand.filter((card) => card.suit === suit.key);
    const ranks = cards.map((card) => card.rank);
    const length = cards.length;
    let strength = [0, 0, 0, 4, 14, 25, 36, 48, 60][length];

    for (const card of cards) {
      strength += { J: 36, "9": 28, A: 16, "10": 13, K: 8, Q: 7, "8": 1, "7": 0 }[card.rank];
    }

    if (ranks.includes("J") && ranks.includes("9")) strength += 24;
    if (ranks.includes("J") && ranks.includes("A")) strength += 9;
    if (ranks.includes("9") && ranks.includes("A")) strength += 8;
    if (ranks.includes("A") && ranks.includes("10")) strength += 8;
    if (ranks.includes("K") && ranks.includes("Q")) strength += 7;
    if (length >= 5 && ranks.includes("J")) strength += 10;
    if (length >= 5 && ranks.includes("9")) strength += 8;
    if (length >= 6) strength += 10;

    const controlCount = cards.filter((card) => ["J", "9", "A", "10"].includes(card.rank)).length;
    suits[suit.key] = { suit: suit.key, cards, ranks, length, strength, controlCount };

    for (const card of cards) {
      if (card.rank === "A") sideAces += 1;
      if (card.rank === "10") sideTens += 1;
    }
    if (!length) voidCount += 1;
    if (length === 1) singletonCount += 1;
  }

  for (const suit of SUITS) {
    const profile = suits[suit.key];
    const sideBonus = SUITS.filter((entry) => entry.key !== suit.key).reduce((sum, sideSuit) => {
      const sideCards = suits[sideSuit.key].cards;
      if (sideCards.some((card) => card.rank === "A")) sum += 7;
      if (
        sideCards.some((card) => card.rank === "10") &&
        sideCards.some((card) => ["A", "K", "Q", "J"].includes(card.rank))
      ) {
        sum += 4;
      }
      return sum;
    }, 0);
    profile.strength += sideBonus + voidCount * 3 + singletonCount * 2;
  }

  const bestSuit = Object.values(suits).sort((a, b) => b.strength - a.strength)[0].suit;
  const defenseStrength =
    sideAces * 10 +
    sideTens * 4 +
    voidCount * 5 +
    Object.values(suits).reduce((sum, profile) => sum + Math.min(profile.controlCount, 2) * 5, 0);

  return {
    suits,
    bestSuit,
    bestStrength: suits[bestSuit].strength,
    sideAces,
    sideTens,
    defenseStrength,
    voidCount,
    singletonCount,
  };
}

function shouldCounterContract(evaluation, current) {
  const target = numericBidValue(current);
  const contractProfile = evaluation.suits[current.suit];
  const sameSuitResistance = contractProfile.length >= 3 ? 8 : 0;
  return evaluation.defenseStrength + sameSuitResistance >= target - 2;
}

function thresholdForBid(value) {
  return {
    80: 60,
    90: 63,
    100: 72,
    110: 80,
    120: 89,
    130: 98,
    140: 107,
    150: 116,
    160: 126,
  }[value] ?? 999;
}

function leadScore(card, trump, hand, play, player, context) {
  const isTrump = card.suit === trump;
  const profile = summarizeSuit(hand, card.suit);
  const master = isMasterCard(card, context.unseenBySuit, trump);
  const attacking = teamOf(player) === play.contract.team;
  let score = cardPoints(card, trump);

  if (isTrump) {
    score += profile.length >= 4 ? 14 : 4;
    score += attacking ? 10 : -2;
    score += master ? 10 : 0;
    score += { J: 10, "9": 7, A: 4, "10": 3, K: 1, Q: 0, "8": -2, "7": -3 }[card.rank];
  } else {
    score += master ? 14 : 0;
    score += card.rank === "A" ? 10 : 0;
    score += card.rank === "10" && master ? 5 : 0;
    score += profile.length <= 2 && ["A", "10"].includes(card.rank) ? 4 : 0;
    score -= profile.length >= 4 && card.rank === "A" ? 3 : 0;
  }

  if (play.completedTricks.length >= 5) {
    score += master ? 5 : 0;
  }

  return score;
}

function discardScore(card, trump, hand, play, context) {
  const isTrump = card.suit === trump;
  const profile = summarizeSuit(hand, card.suit);
  const master = isMasterCard(card, context.unseenBySuit, trump);
  let score = cardPoints(card, trump) * 6;

  if (isTrump) score += 24;
  if (master) score += 16;
  if (profile.length === 1) score -= 3;
  if (!isTrump && ["7", "8", "9"].includes(card.rank)) score -= 4;
  if (!isTrump && card.rank === "10" && !master) score += 5;

  return score;
}

function winningCost(card, trump, hand, play, context) {
  let score = discardScore(card, trump, hand, play, context);
  if (card.suit === trump) score += 12;
  if (play.trick.length === 3) score -= cardPoints(card, trump);
  return score;
}

function wouldCardWin(card, trick, trump, player) {
  const next = [...trick, { player, card }];
  return determineTrickWinner(next, trump).player === player;
}

function summarizeSuit(hand, suit) {
  const cards = hand.filter((card) => card.suit === suit);
  return {
    length: cards.length,
  };
}

function buildPlayContext(play, hand) {
  const knownCards = new Set(hand.map((card) => card.id));
  for (const trick of play.completedTricks) {
    for (const entry of trick) knownCards.add(entry.card.id);
  }
  for (const entry of play.trick) {
    knownCards.add(entry.card.id);
  }

  const unseenBySuit = {};
  for (const suit of SUITS) {
    unseenBySuit[suit.key] = createDeck()
      .filter((card) => card.suit === suit.key && !knownCards.has(card.id))
      .map((card) => card.rank);
  }
  return { unseenBySuit };
}

function isMasterCard(card, unseenBySuit, trump) {
  const unseen = unseenBySuit[card.suit] || [];
  const order = card.suit === trump ? TRUMP_ORDER : PLAIN_ORDER;
  const myIndex = order.indexOf(card.rank);
  return unseen.every((rank) => order.indexOf(rank) >= myIndex);
}

function randomInt(min, max) {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}
