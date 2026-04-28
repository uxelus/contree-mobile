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
        status: MatchStatus.IN_PROGRESS,
        stake,
        targetScore: gameMode.targetScore || 701,
        startedAt: new Date(),
        participants: {
          create: [
            {
              userId,
              displayName: user.username,
              seat: 0,
              team: HUMAN_TEAM_INDEX,
              role: ParticipantRole.HUMAN,
            },
            ...BOT_PARTICIPANTS.map((participant) => ({
              ...participant,
              role: ParticipantRole.BOT,
            })),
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
    table: createServerTableSelection(stake, result.match.id, result.match.startedAt?.toISOString()),
    wallet: result.wallet,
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
