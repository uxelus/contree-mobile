import { MatchStatus, ParticipantOutcome, ParticipantRole, WalletTransactionKind } from "@prisma/client";
import { HttpError } from "../lib/http-error.js";
import { prisma } from "../lib/prisma.js";
import {
  createServerTableSelection,
  DEFAULT_GAME_MODE_SLUG,
  DEFAULT_TABLE_STAKES,
  getTablePayoutPerWinner,
  HUMAN_TEAM_INDEX,
} from "./domain.js";

const BOT_PARTICIPANTS = [
  { seat: 1, team: 1, displayName: "Bot droite" },
  { seat: 2, team: 0, displayName: "Partenaire" },
  { seat: 3, team: 1, displayName: "Bot gauche" },
];

const SIMULATED_REMOTE_PLAYER_NAMES = [
  "Clara",
  "Noah",
  "Lina",
  "Mael",
  "Jade",
  "Ethan",
  "Mila",
  "Sacha",
  "Nina",
  "Lucas",
];

export async function createMatchForUser(userId, input) {
  const stake = Number(input.stake || 0);

  if (!DEFAULT_TABLE_STAKES.includes(stake)) {
    throw new HttpError(400, "Mise de table invalide.");
  }

  const [user, gameMode] = await Promise.all([
    prisma.user.findUnique({
      where: { id: userId },
      include: { wallet: true },
    }),
    prisma.gameMode.findUnique({
      where: { slug: DEFAULT_GAME_MODE_SLUG },
    }),
  ]);

  if (!user?.wallet) {
    throw new HttpError(404, "Wallet joueur introuvable.");
  }

  if (!gameMode) {
    throw new HttpError(500, "Mode de jeu par défaut introuvable.");
  }

  if (user.wallet.balance < stake) {
    throw new HttpError(400, "Solde insuffisant pour cette table.");
  }

  const result = await prisma.$transaction(async (tx) => {
    const nextBalance = user.wallet.balance - stake;
    const match = await tx.match.create({
      data: {
        gameModeId: gameMode.id,
        status: MatchStatus.PENDING,
        stake,
        targetScore: gameMode.targetScore || 701,
        participants: {
          create: [
            {
              userId,
              displayName: user.username,
              seat: 0,
              team: HUMAN_TEAM_INDEX,
              role: ParticipantRole.HUMAN,
            },
          ],
        },
      },
    });

    const wallet = await tx.wallet.update({
      where: { userId },
      data: {
        balance: nextBalance,
      },
    });

    await tx.walletTransaction.create({
      data: {
        userId,
        walletId: wallet.id,
        kind: WalletTransactionKind.TABLE_BUY_IN,
        amount: -stake,
        balanceAfter: nextBalance,
        reason: "MATCH_BUY_IN",
        metadataJson: JSON.stringify({ matchId: match.id, stake }),
      },
    });

    return {
      match,
      wallet,
    };
  });

  return {
    table: createServerTableSelection(stake, result.match.id, null, {
      status: result.match.status,
    }),
    wallet: result.wallet,
  };
}

export async function prepareMatchForUser(userId, matchId) {
  const match = await prisma.match.findUnique({
    where: { id: matchId },
    include: {
      gameMode: true,
      participants: true,
    },
  });

  if (!match) {
    throw new HttpError(404, "Match introuvable.");
  }

  const ownerParticipant = match.participants.find((participant) => participant.userId === userId);
  if (!ownerParticipant) {
    throw new HttpError(403, "Ce match n'appartient pas à ce joueur.");
  }

  if (![MatchStatus.PENDING, MatchStatus.IN_PROGRESS].includes(match.status)) {
    throw new HttpError(400, "Ce match ne peut plus être préparé.");
  }

  let hydratedMatch = match;
  let humanOpponentsFound = match.participants.filter(
    (participant) => participant.role === ParticipantRole.HUMAN && participant.userId !== userId
  ).length;

  if (match.status === MatchStatus.PENDING && match.participants.length === 1) {
    humanOpponentsFound = pickHumanOpponentCount();
    const seatSlots = shuffle([...BOT_PARTICIPANTS]);
    const humanSeatIds = new Set(seatSlots.slice(0, humanOpponentsFound).map((slot) => slot.seat));
    const participantRows = BOT_PARTICIPANTS.map((slot, index) => {
      if (humanSeatIds.has(slot.seat)) {
        return {
          matchId,
          seat: slot.seat,
          team: slot.team,
          displayName: pickRemotePlayerName(match.id, slot.seat, index),
          role: ParticipantRole.HUMAN,
        };
      }

      return {
        matchId,
        seat: slot.seat,
        team: slot.team,
        displayName: slot.displayName,
        role: ParticipantRole.BOT,
      };
    });

    const startedAt = new Date();

    await prisma.$transaction(async (tx) => {
      await tx.matchParticipant.createMany({
        data: participantRows,
      });

      await tx.match.update({
        where: { id: matchId },
        data: {
          status: MatchStatus.IN_PROGRESS,
          startedAt,
        },
      });
    });

    hydratedMatch = await prisma.match.findUnique({
      where: { id: matchId },
      include: {
        gameMode: true,
        participants: true,
      },
    });
  }

  if (!hydratedMatch) {
    throw new HttpError(500, "Impossible de préparer le match.");
  }

  const lobby = buildLobbySnapshot(hydratedMatch, userId, humanOpponentsFound);

  return {
    table: createServerTableSelection(
      hydratedMatch.stake,
      hydratedMatch.id,
      hydratedMatch.startedAt?.toISOString() || null,
      {
        status: hydratedMatch.status,
        humansFound: lobby.humanOpponentsFound,
        botsFilled: lobby.botsFilled,
      }
    ),
    lobby,
  };
}

export async function settleMatchForUser(userId, matchId, input) {
  const teamScores = Array.isArray(input.teamScores) ? input.teamScores.map((value) => Number(value || 0)) : [0, 0];
  if (teamScores.length < 2) {
    throw new HttpError(400, "Scores de match invalides.");
  }

  const match = await prisma.match.findUnique({
    where: { id: matchId },
    include: {
      participants: true,
      gameMode: true,
    },
  });

  if (!match) {
    throw new HttpError(404, "Match introuvable.");
  }

  if (![MatchStatus.IN_PROGRESS, MatchStatus.PENDING].includes(match.status)) {
    throw new HttpError(400, "Ce match ne peut plus être réglé.");
  }

  const humanParticipant = match.participants.find((participant) => participant.userId === userId);
  if (!humanParticipant) {
    throw new HttpError(403, "Ce match n'appartient pas à ce joueur.");
  }

  const humanWon = teamScores[0] > teamScores[1];
  const winningTeam = teamScores[0] === teamScores[1] ? null : humanWon ? 0 : 1;
  const payout = humanWon ? getTablePayoutPerWinner(match.stake) : 0;
  const netChange = humanWon ? payout - match.stake : -match.stake;

  const result = await prisma.$transaction(async (tx) => {
    const wallet = await tx.wallet.findUnique({
      where: { userId },
    });
    const stats = await tx.playerStats.findUnique({
      where: { userId },
    });

    if (!wallet || !stats) {
      throw new HttpError(404, "Données joueur introuvables.");
    }

    const nextBalance = wallet.balance + payout;

    await tx.match.update({
      where: { id: matchId },
      data: {
        status: MatchStatus.FINISHED,
        winningTeam,
        endedAt: new Date(),
      },
    });

    for (const participant of match.participants) {
      const participantTeamScore = teamScores[participant.team] ?? 0;
      const opponentTeamScore = teamScores[participant.team === 0 ? 1 : 0] ?? 0;
      const outcome = participant.team === winningTeam
        ? ParticipantOutcome.WIN
        : winningTeam === null
          ? ParticipantOutcome.DRAW
          : ParticipantOutcome.LOSS;

      await tx.matchParticipant.update({
        where: { id: participant.id },
        data: {
          outcome,
          score: participantTeamScore,
          pointsFor: participantTeamScore,
          pointsAgainst: opponentTeamScore,
          payout: participant.userId === userId ? payout : 0,
          netChange: participant.userId === userId ? netChange : 0,
        },
      });
    }

    if (payout > 0) {
      await tx.wallet.update({
        where: { userId },
        data: {
          balance: nextBalance,
        },
      });

      await tx.walletTransaction.create({
        data: {
          userId,
          walletId: wallet.id,
          kind: WalletTransactionKind.MATCH_PAYOUT,
          amount: payout,
          balanceAfter: nextBalance,
          reason: "MATCH_SETTLEMENT",
          metadataJson: JSON.stringify({ matchId, payout, stake: match.stake }),
        },
      });
    }

    await tx.playerStats.update({
      where: { userId },
      data: {
        gamesPlayed: { increment: 1 },
        wins: { increment: humanWon ? 1 : 0 },
        losses: { increment: humanWon ? 0 : 1 },
        totalPointsFor: { increment: teamScores[0] },
        totalPointsAgainst: { increment: teamScores[1] },
        netCesterse: { increment: netChange },
        bestStakeWin: humanWon ? Math.max(stats.bestStakeWin, match.stake) : stats.bestStakeWin,
      },
    });

    return {
      humanWon,
      stake: match.stake,
      payout,
      netChange,
      nextBalance,
    };
  });

  return result;
}

export async function forfeitMatchForUser(userId, matchId) {
  const match = await prisma.match.findUnique({
    where: { id: matchId },
    include: {
      participants: true,
    },
  });

  if (!match) {
    throw new HttpError(404, "Match introuvable.");
  }

  if (![MatchStatus.IN_PROGRESS, MatchStatus.PENDING].includes(match.status)) {
    throw new HttpError(400, "Ce match ne peut plus être abandonné.");
  }

  const humanParticipant = match.participants.find((participant) => participant.userId === userId);
  if (!humanParticipant) {
    throw new HttpError(403, "Ce match n'appartient pas à ce joueur.");
  }

  await prisma.$transaction(async (tx) => {
    const stats = await tx.playerStats.findUnique({
      where: { userId },
    });

    if (!stats) {
      throw new HttpError(404, "Stats joueur introuvables.");
    }

    await tx.match.update({
      where: { id: matchId },
      data: {
        status: MatchStatus.FORFEITED,
        winningTeam: 1,
        endedAt: new Date(),
      },
    });

    for (const participant of match.participants) {
      const outcome =
        participant.userId === userId
          ? ParticipantOutcome.FORFEIT
          : participant.team === 1
            ? ParticipantOutcome.WIN
            : ParticipantOutcome.LOSS;

      await tx.matchParticipant.update({
        where: { id: participant.id },
        data: {
          outcome,
          score: participant.team === 0 ? 0 : 701,
          pointsFor: participant.team === 0 ? 0 : 701,
          pointsAgainst: participant.team === 0 ? 701 : 0,
          payout: 0,
          netChange: participant.userId === userId ? -match.stake : 0,
        },
      });
    }

    await tx.playerStats.update({
      where: { userId },
      data: {
        gamesPlayed: { increment: 1 },
        losses: { increment: 1 },
        totalPointsFor: { increment: 0 },
        totalPointsAgainst: { increment: 701 },
        netCesterse: { increment: -match.stake },
        bestStakeWin: stats.bestStakeWin,
      },
    });
  });

  return {
    stake: match.stake,
    netChange: -match.stake,
  };
}

function buildLobbySnapshot(match, userId, humanOpponentsFound) {
  const seats = [0, 1, 2, 3].map((seat) => {
    const participant = match.participants.find((entry) => entry.seat === seat);
    if (!participant) {
      return {
        seat,
        team: seat === 0 || seat === 2 ? 0 : 1,
        role: "WAITING",
        displayName: "En attente",
        isCurrentUser: false,
      };
    }

    return {
      seat,
      team: participant.team,
      role: participant.userId === userId ? "YOU" : participant.role,
      displayName: participant.userId === userId ? "Vous" : participant.displayName,
      isCurrentUser: participant.userId === userId,
    };
  });

  const botsFilled = seats.filter((seat) => seat.role === ParticipantRole.BOT).length;
  const noPlayersFound = humanOpponentsFound === 0;

  return {
    ready: match.status === MatchStatus.IN_PROGRESS,
    humanOpponentsFound,
    botsFilled,
    noPlayersFound,
    seats,
    message: noPlayersFound
      ? "Aucun joueur disponible n'a été trouvé. La table est complétée par des bots."
      : botsFilled > 0
        ? `Table complétée avec ${humanOpponentsFound} joueur${humanOpponentsFound > 1 ? "s" : ""} et ${botsFilled} bot${botsFilled > 1 ? "s" : ""}.`
        : "Quatre joueurs sont prêts. La partie démarre.",
  };
}

function pickHumanOpponentCount() {
  const roll = Math.random();
  if (roll < 0.22) return 0;
  if (roll < 0.56) return 1;
  if (roll < 0.82) return 2;
  return 3;
}

function pickRemotePlayerName(matchId, seat, index) {
  const seed = [...`${matchId}-${seat}-${index}`].reduce((sum, char) => sum + char.charCodeAt(0), 0);
  return SIMULATED_REMOTE_PLAYER_NAMES[seed % SIMULATED_REMOTE_PLAYER_NAMES.length];
}

function shuffle(values) {
  const copy = [...values];
  for (let index = copy.length - 1; index > 0; index -= 1) {
    const swapIndex = Math.floor(Math.random() * (index + 1));
    [copy[index], copy[swapIndex]] = [copy[swapIndex], copy[index]];
  }
  return copy;
}
