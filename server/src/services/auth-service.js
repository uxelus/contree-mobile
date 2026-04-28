import { env } from "../config/env.js";
import { HttpError } from "../lib/http-error.js";
import { prisma } from "../lib/prisma.js";
import { DEFAULT_GAME_CODE, DEFAULT_TABLE_STAKES, buildAuthPayload, createStarterWalletEntries } from "./domain.js";

export async function register(input) {
  const rawUsername = String(input.username || "").trim();
  const username = rawUsername.toLowerCase();
  const email = String(input.email || "").trim().toLowerCase();
  const password = String(input.password || "").trim();

  if (!username) {
    throw new HttpError(400, "Identifiant requis.");
  }

  if (!email) {
    throw new HttpError(400, "Adresse mail requise.");
  }

  if (password.length < 4) {
    throw new HttpError(400, "Le mot de passe doit contenir au moins 4 caractères.");
  }

  const existing = await prisma.user.findFirst({
    where: {
      OR: [{ username }, { email }],
    },
  });

  if (existing) {
    throw new HttpError(409, "Un compte existe déjà avec cet identifiant.");
  }

  const isAdmin = env.adminEmails.includes(email) || env.adminEmails.includes(username.toLowerCase());

  const user = await prisma.$transaction(async (tx) => {
    const created = await tx.user.create({
      data: {
        username,
        email,
        passwordHash: `dev:${password}`,
        isAdmin,
        profile: {
          create: {
            pseudo: rawUsername,
          },
        },
        settings: {
          create: {
            language: "fr",
            soundEnabled: true,
          },
        },
        wallet: {
          create: {
            balance: isAdmin ? 50000 : 1000,
            currencyCode: "CESTERSE",
            lastDailyCreditAt: new Date(),
          },
        },
        stats: {
          create: {},
        },
      },
      include: {
        profile: true,
        settings: true,
        wallet: true,
        stats: true,
      },
    });

    const initialAmount = isAdmin ? 50000 : 1000;
    const entries = createStarterWalletEntries(created.id, created.wallet.id, initialAmount);
    await tx.walletTransaction.createMany({ data: entries });
    return created;
  });

  return buildAuthPayload(user, {
    gameCode: DEFAULT_GAME_CODE,
    tableStakes: DEFAULT_TABLE_STAKES,
  });
}

export async function login(input) {
  const username = String(input.username || "").trim().toLowerCase();
  const password = String(input.password || "").trim();

  if (!username || !password) {
    throw new HttpError(400, "Identifiant et mot de passe requis.");
  }

  const user = await prisma.user.findFirst({
    where: {
      OR: [{ username }, { email: username.toLowerCase() }],
    },
    include: {
      profile: true,
      settings: true,
      wallet: true,
      stats: true,
    },
  });

  if (!user || user.passwordHash !== `dev:${password}`) {
    throw new HttpError(401, "Identifiants invalides.");
  }

  return buildAuthPayload(user, {
    gameCode: DEFAULT_GAME_CODE,
    tableStakes: DEFAULT_TABLE_STAKES,
  });
}
