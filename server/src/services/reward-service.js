import { MissionPeriod, ParticipantOutcome, WalletTransactionKind } from "@prisma/client";
import { HttpError } from "../lib/http-error.js";
import { prisma } from "../lib/prisma.js";
import { ensureDefaultMissionDefinitions } from "./mission-catalog-service.js";

const DAILY_BONUS_AMOUNT = 400;

export async function getRewardCenterForUser(userId, now = new Date()) {
  await ensureDefaultMissionDefinitions();

  const [user, wallet, definitions, stats] = await Promise.all([
    prisma.user.findUnique({
      where: { id: userId },
      select: { createdAt: true },
    }),
    prisma.wallet.findUnique({
      where: { userId },
    }),
    prisma.missionDefinition.findMany({
      where: { isActive: true },
      orderBy: [{ period: "asc" }, { createdAt: "desc" }],
      take: 12,
    }),
    prisma.playerStats.findUnique({
      where: { userId },
    }),
  ]);

  if (!user || !wallet || !stats) {
    throw new HttpError(404, "Données de rewards introuvables.");
  }

  const daily = buildDailyRewardState(wallet, user.createdAt, now);
  const missions = [];

  for (const definition of definitions) {
    const mission = await buildMissionState(userId, definition, now);
    missions.push(mission);
  }

  const claimableMissionCount = missions.filter((mission) => mission.status === "claimable").length;
  const claimedMissionCount = missions.filter((mission) => mission.status === "claimed").length;
  const summary = {
    claimableCount: claimableMissionCount + (daily.claimable ? 1 : 0),
    claimableCesterse:
      (daily.claimable ? daily.amount : 0) +
      missions
        .filter((mission) => mission.status === "claimable")
        .reduce((total, mission) => total + mission.rewardAmount, 0),
    missionCompletionRate: missions.length
      ? Math.round((claimedMissionCount / missions.length) * 100)
      : 0,
    claimedMissionCount,
    totalMissionCount: missions.length,
  };

  return {
    daily,
    missions,
    summary,
    stats: {
      gamesPlayed: stats.gamesPlayed,
      wins: stats.wins,
    },
  };
}

export async function claimDailyRewardForUser(userId, now = new Date()) {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { createdAt: true },
  });

  if (!user) {
    throw new HttpError(404, "Utilisateur introuvable.");
  }

  return prisma.$transaction(async (tx) => {
    const wallet = await tx.wallet.findUnique({
      where: { userId },
    });

    if (!wallet) {
      throw new HttpError(404, "Wallet introuvable.");
    }

    const daily = buildDailyRewardState(wallet, user.createdAt, now);
    if (!daily.claimable) {
      throw new HttpError(400, "Bonus quotidien indisponible pour le moment.");
    }

    const nextBalance = wallet.balance + DAILY_BONUS_AMOUNT;
    const rewardDate = daily.availableAt ? new Date(daily.availableAt) : now;

    const updatedWallet = await tx.wallet.update({
      where: { userId },
      data: {
        balance: nextBalance,
        lastDailyCreditAt: rewardDate,
      },
    });

    await tx.walletTransaction.create({
      data: {
        userId,
        walletId: wallet.id,
        kind: WalletTransactionKind.DAILY_REWARD,
        amount: DAILY_BONUS_AMOUNT,
        balanceAfter: nextBalance,
        reason: "DAILY_LOGIN_BONUS",
        metadataJson: JSON.stringify({ rewardDate: rewardDate.toISOString() }),
      },
    });

    return {
      amount: DAILY_BONUS_AMOUNT,
      wallet: updatedWallet,
      daily: buildDailyRewardState(updatedWallet, user.createdAt, now),
    };
  });
}

export async function claimMissionRewardForUser(userId, missionId, now = new Date()) {
  const definition = await prisma.missionDefinition.findUnique({
    where: { id: missionId },
  });

  if (!definition || !definition.isActive) {
    throw new HttpError(404, "Mission introuvable.");
  }

  const mission = await buildMissionState(userId, definition, now);
  if (!mission.completed) {
    throw new HttpError(400, "Mission non terminée.");
  }
  if (mission.claimed) {
    throw new HttpError(400, "Récompense déjà récupérée pour cette période.");
  }

  return prisma.$transaction(async (tx) => {
    const wallet = await tx.wallet.findUnique({
      where: { userId },
    });

    if (!wallet) {
      throw new HttpError(404, "Wallet introuvable.");
    }

    const progress = await tx.missionProgress.upsert({
      where: {
        missionDefinitionId_userId: {
          missionDefinitionId: missionId,
          userId,
        },
      },
      update: {
        progress: mission.progress,
        target: mission.target,
        completedAt: mission.completedAt ? new Date(mission.completedAt) : now,
        claimedAt: now,
      },
      create: {
        missionDefinitionId: missionId,
        userId,
        progress: mission.progress,
        target: mission.target,
        completedAt: mission.completedAt ? new Date(mission.completedAt) : now,
        claimedAt: now,
      },
    });

    const nextBalance = wallet.balance + definition.rewardAmount;
    const updatedWallet = await tx.wallet.update({
      where: { userId },
      data: {
        balance: nextBalance,
      },
    });

    await tx.walletTransaction.create({
      data: {
        userId,
        walletId: wallet.id,
        kind: WalletTransactionKind.GRANT,
        amount: definition.rewardAmount,
        balanceAfter: nextBalance,
        reason: "MISSION_REWARD",
        metadataJson: JSON.stringify({ missionId, progressId: progress.id }),
      },
    });

    return {
      missionId,
      rewardAmount: definition.rewardAmount,
      wallet: updatedWallet,
    };
  });
}

function buildDailyRewardState(wallet, createdAt, now) {
  const lastCredit = wallet.lastDailyCreditAt ? new Date(wallet.lastDailyCreditAt) : new Date(createdAt);
  const availableAt = getNextDailyRewardAfter(lastCredit);
  return {
    amount: DAILY_BONUS_AMOUNT,
    claimable: now >= availableAt,
    availableAt: availableAt.toISOString(),
    lastClaimedAt: wallet.lastDailyCreditAt ? new Date(wallet.lastDailyCreditAt).toISOString() : null,
  };
}

async function buildMissionState(userId, definition, now) {
  const periodRange = getPeriodRange(definition.period, now);
  const objective = parseObjective(definition.objectiveJson);

  const progressRecord = await prisma.missionProgress.findUnique({
    where: {
      missionDefinitionId_userId: {
        missionDefinitionId: definition.id,
        userId,
      },
    },
  });

  const activeProgress = isProgressInCurrentWindow(progressRecord, periodRange.start)
    ? progressRecord
    : null;

  const progress = await computeMissionProgress(userId, definition, objective, periodRange);
  const completed = progress >= objective.value;
  const completedAt = completed
    ? activeProgress?.completedAt?.toISOString() || now.toISOString()
    : null;
  const claimed = Boolean(activeProgress?.claimedAt && activeProgress.claimedAt >= periodRange.start);
  const progressRatio = objective.value > 0 ? Math.min(progress / objective.value, 1) : 0;
  const status = claimed ? "claimed" : completed ? "claimable" : "active";

  await prisma.missionProgress.upsert({
    where: {
      missionDefinitionId_userId: {
        missionDefinitionId: definition.id,
        userId,
      },
    },
    update: {
      progress,
      target: objective.value,
      completedAt: completed ? new Date(completedAt) : null,
      claimedAt: claimed ? activeProgress.claimedAt : null,
    },
    create: {
      missionDefinitionId: definition.id,
      userId,
      progress,
      target: objective.value,
      completedAt: completed ? new Date(completedAt) : null,
      claimedAt: null,
    },
  });

  return {
    id: definition.id,
    slug: definition.slug,
    title: definition.title,
    description: definition.description,
    period: definition.period,
    rewardAmount: definition.rewardAmount,
    progress,
    target: objective.value,
    progressRatio,
    completed,
    claimed,
    status,
    completedAt,
    resetsAt: periodRange.end.toISOString(),
    category: objective.category || "general",
    rarity: objective.rarity || "common",
    accent: objective.accent || "mint",
    periodLabel: definition.period === MissionPeriod.DAILY ? "Quotidienne" : "Hebdomadaire",
  };
}

async function computeMissionProgress(userId, definition, objective, periodRange) {
  const baseWhere = {
    userId,
    match: {
      status: "FINISHED",
      endedAt: {
        gte: periodRange.start,
        lt: periodRange.end,
      },
    },
  };

  if (definition.gameModeId) {
    baseWhere.match.gameModeId = definition.gameModeId;
  }

  if (objective.type === "matches_completed") {
    return prisma.matchParticipant.count({
      where: baseWhere,
    });
  }

  if (objective.type === "wins") {
    return prisma.matchParticipant.count({
      where: {
        ...baseWhere,
        outcome: ParticipantOutcome.WIN,
      },
    });
  }

  if (objective.type === "points_scored") {
    const aggregate = await prisma.matchParticipant.aggregate({
      where: baseWhere,
      _sum: {
        pointsFor: true,
      },
    });
    return Number(aggregate._sum.pointsFor || 0);
  }

  if (objective.type === "stake_matches_completed") {
    return prisma.matchParticipant.count({
      where: {
        ...baseWhere,
        match: {
          ...baseWhere.match,
          stake: {
            gte: Number(objective.minStake || 0),
          },
        },
      },
    });
  }

  if (objective.type === "net_positive_cesterse") {
    const aggregate = await prisma.matchParticipant.aggregate({
      where: {
        ...baseWhere,
        netChange: {
          gt: 0,
        },
      },
      _sum: {
        netChange: true,
      },
    });
    return Number(aggregate._sum.netChange || 0);
  }

  return 0;
}

function parseObjective(json) {
  try {
    const parsed = JSON.parse(json || "{}");
    return {
      type: parsed.type || "matches_completed",
      value: Number(parsed.value || 1),
      minStake: parsed.minStake ? Number(parsed.minStake) : 0,
      category: parsed.category || "general",
      rarity: parsed.rarity || "common",
      accent: parsed.accent || "mint",
    };
  } catch {
    return {
      type: "matches_completed",
      value: 1,
      minStake: 0,
      category: "general",
      rarity: "common",
      accent: "mint",
    };
  }
}

function getPeriodRange(period, now) {
  const start = new Date(now);
  start.setHours(0, 0, 0, 0);

  if (period === MissionPeriod.WEEKLY) {
    const day = start.getDay();
    const delta = day === 0 ? 6 : day - 1;
    start.setDate(start.getDate() - delta);
  }

  const end = new Date(start);
  if (period === MissionPeriod.WEEKLY) {
    end.setDate(end.getDate() + 7);
  } else {
    end.setDate(end.getDate() + 1);
  }

  return { start, end };
}

function isProgressInCurrentWindow(progressRecord, periodStart) {
  if (!progressRecord) return false;
  return progressRecord.updatedAt >= periodStart;
}

function getNextDailyRewardAfter(dateLike) {
  const value = new Date(dateLike);
  const next = new Date(value);
  next.setHours(0, 30, 0, 0);
  if (next <= value) {
    next.setDate(next.getDate() + 1);
  }
  return next;
}
