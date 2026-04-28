import { HttpError } from "../lib/http-error.js";
import { prisma } from "../lib/prisma.js";
export {
  claimDailyRewardForUser,
  claimMissionRewardForUser,
  getRewardCenterForUser,
} from "./reward-service.js";

export async function getProfileForUser(userId) {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    include: {
      profile: true,
      settings: true,
    },
  });

  if (!user) {
    throw new HttpError(404, "Utilisateur introuvable.");
  }

  return {
    id: user.id,
    username: user.username,
    email: user.email,
    isAdmin: user.isAdmin,
    profile: user.profile,
    settings: user.settings,
  };
}

export async function updateProfileForUser(userId, input) {
  const profile = await prisma.profile.update({
    where: { userId },
    data: {
      pseudo: sanitize(input.pseudo),
      firstName: sanitize(input.firstName),
      country: sanitize(input.country),
      city: sanitize(input.city),
      avatarUrl: sanitize(input.avatarUrl),
    },
  });

  const user = await prisma.user.update({
    where: { id: userId },
    data: {
      email: sanitizeEmail(input.email),
    },
    include: {
      settings: true,
    },
  });

  return {
    id: user.id,
    username: user.username,
    email: user.email,
    isAdmin: user.isAdmin,
    profile,
    settings: user.settings,
  };
}

export async function getWalletForUser(userId) {
  const wallet = await prisma.wallet.findUnique({
    where: { userId },
    include: {
      transactions: {
        orderBy: { createdAt: "desc" },
        take: 20,
      },
    },
  });

  if (!wallet) {
    throw new HttpError(404, "Wallet introuvable.");
  }

  return wallet;
}

export async function getStatsForUser(userId) {
  const stats = await prisma.playerStats.findUnique({
    where: { userId },
  });

  if (!stats) {
    throw new HttpError(404, "Stats introuvables.");
  }

  return stats;
}

export async function getHistoryForUser(userId) {
  const entries = await prisma.matchParticipant.findMany({
    where: {
      userId,
    },
    orderBy: {
      createdAt: "desc",
    },
    take: 30,
    include: {
      match: {
        include: {
          gameMode: true,
        },
      },
    },
  });

  return entries.map((entry) => ({
    id: entry.id,
    playedAt: entry.match.endedAt || entry.createdAt,
    startedAt: entry.match.startedAt,
    stake: entry.match.stake,
    won: entry.outcome === "WIN",
    resultLabel:
      entry.outcome === "WIN"
        ? "Victoire"
        : entry.outcome === "FORFEIT"
          ? "Abandon"
          : entry.outcome === "LOSS"
            ? "Défaite"
            : "Résultat inconnu",
    netChange: entry.netChange,
    payout: entry.payout,
    teamScore: entry.pointsFor,
    opponentScore: entry.pointsAgainst,
    gameMode: entry.match.gameMode?.name || null,
    status: entry.match.status,
  }));
}

function sanitize(value) {
  const result = String(value || "").trim();
  return result || null;
}

function sanitizeEmail(value) {
  const result = String(value || "").trim().toLowerCase();
  return result || null;
}
