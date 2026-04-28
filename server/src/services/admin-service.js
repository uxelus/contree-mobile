import { MatchStatus, ParticipantRole, WalletTransactionKind } from "@prisma/client";
import { HttpError } from "../lib/http-error.js";
import { prisma } from "../lib/prisma.js";
import { getGameConfig, updateGameConfig } from "./app-config-service.js";
import { getHistoryForUser } from "./me-service.js";
import { getRewardCenterForUser } from "./reward-service.js";

export async function getAdminDashboard() {
  const [
    totalUsers,
    adminUsers,
    activePlayers,
    totalMatches,
    finishedMatches,
    liveMatches,
    activeMissionDefinitions,
    totalWalletBalance,
    rewardClaims,
    users,
    recentMatches,
    gameConfig,
  ] = await Promise.all([
    prisma.user.count(),
    prisma.user.count({ where: { isAdmin: true } }),
    prisma.playerStats.count({ where: { gamesPlayed: { gt: 0 } } }),
    prisma.match.count(),
    prisma.match.count({ where: { status: MatchStatus.FINISHED } }),
    prisma.match.count({ where: { status: { in: [MatchStatus.PENDING, MatchStatus.IN_PROGRESS] } } }),
    prisma.missionDefinition.count({ where: { isActive: true } }),
    prisma.wallet.aggregate({ _sum: { balance: true } }),
    prisma.walletTransaction.count({
      where: {
        OR: [
          { kind: WalletTransactionKind.DAILY_REWARD },
          { reason: "MISSION_REWARD" },
        ],
      },
    }),
    prisma.user.findMany({
      include: {
        profile: true,
        wallet: true,
        stats: true,
      },
      take: 40,
    }),
    prisma.match.findMany({
      include: {
        gameMode: true,
        participants: true,
      },
      orderBy: { createdAt: "desc" },
      take: 8,
    }),
    getGameConfig(),
  ]);

  return {
    overview: {
      totalUsers,
      adminUsers,
      activePlayers,
      totalMatches,
      finishedMatches,
      liveMatches,
      activeMissionDefinitions,
      rewardClaims,
      totalWalletBalance: Number(totalWalletBalance._sum.balance || 0),
    },
    users: users
      .map((user) => ({
        id: user.id,
        username: user.username,
        displayName: user.profile?.pseudo || user.username,
        email: user.email || "",
        isAdmin: user.isAdmin,
        balance: Number(user.wallet?.balance || 0),
        gamesPlayed: Number(user.stats?.gamesPlayed || 0),
        wins: Number(user.stats?.wins || 0),
        losses: Number(user.stats?.losses || 0),
        netCesterse: Number(user.stats?.netCesterse || 0),
        createdAt: user.createdAt.toISOString(),
      }))
      .sort((left, right) =>
        Number(right.isAdmin) - Number(left.isAdmin)
        || right.balance - left.balance
        || right.gamesPlayed - left.gamesPlayed
        || left.displayName.localeCompare(right.displayName, "fr")
      ),
    recentMatches: recentMatches.map((match) => ({
      id: match.id,
      stake: match.stake,
      status: match.status,
      gameMode: match.gameMode?.name || "Mode inconnu",
      startedAt: match.startedAt?.toISOString() || null,
      endedAt: match.endedAt?.toISOString() || null,
      createdAt: match.createdAt.toISOString(),
      humanPlayers: match.participants
        .filter((participant) => participant.role === ParticipantRole.HUMAN)
        .map((participant) => participant.displayName),
    })),
    gameConfig,
    updatedAt: new Date().toISOString(),
  };
}

export async function getAdminUserDetail(userId) {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    include: {
      profile: true,
      settings: true,
      wallet: true,
      stats: true,
      walletTransactions: {
        orderBy: { createdAt: "desc" },
        take: 8,
      },
    },
  });

  if (!user) {
    throw new HttpError(404, "Utilisateur introuvable.");
  }

  const [history, rewards] = await Promise.all([
    getHistoryForUser(userId),
    getRewardCenterForUser(userId),
  ]);

  return {
    id: user.id,
    username: user.username,
    email: user.email,
    isAdmin: user.isAdmin,
    createdAt: user.createdAt.toISOString(),
    profile: user.profile,
    settings: user.settings,
    wallet: user.wallet,
    stats: user.stats,
    history: history.slice(0, 8),
    rewards: {
      daily: rewards.daily,
      summary: rewards.summary,
      missions: rewards.missions.slice(0, 6),
    },
    transactions: user.walletTransactions.map((transaction) => ({
      id: transaction.id,
      kind: transaction.kind,
      reason: transaction.reason,
      amount: transaction.amount,
      balanceAfter: transaction.balanceAfter,
      createdAt: transaction.createdAt.toISOString(),
    })),
  };
}

export async function saveAdminGameConfig(input) {
  return updateGameConfig(input);
}
