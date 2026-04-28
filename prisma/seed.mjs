import {
  MatchStatus,
  ParticipantOutcome,
  ParticipantRole,
  PrismaClient,
  WalletTransactionKind,
} from "@prisma/client";
import { DEFAULT_MISSIONS, serializeMissionObjective } from "../server/src/services/default-missions.js";
import { getTablePayoutPerWinner } from "../server/src/services/domain.js";

const prisma = new PrismaClient();
const DEMO_PASSWORD = "demo1234";

const DEMO_USERS = [
  {
    username: "claire",
    email: "claire@example.com",
    pseudo: "Claire",
    firstName: "Claire",
    city: "Lyon",
    country: "France",
    balance: 3180,
    stats: { gamesPlayed: 12, wins: 8, losses: 4, totalPointsFor: 8086, totalPointsAgainst: 6942, netCesterse: 1780, bestStakeWin: 1000 },
  },
  {
    username: "marc",
    email: "marc@example.com",
    pseudo: "Marc",
    firstName: "Marc",
    city: "Toulouse",
    country: "France",
    balance: 1180,
    stats: { gamesPlayed: 9, wins: 4, losses: 5, totalPointsFor: 6084, totalPointsAgainst: 6311, netCesterse: 180, bestStakeWin: 500 },
  },
  {
    username: "sophie",
    email: "sophie@example.com",
    pseudo: "Sophie",
    firstName: "Sophie",
    city: "Nantes",
    country: "France",
    balance: 4620,
    stats: { gamesPlayed: 15, wins: 10, losses: 5, totalPointsFor: 10274, totalPointsAgainst: 8340, netCesterse: 2620, bestStakeWin: 1000 },
  },
  {
    username: "lucas",
    email: "lucas@example.com",
    pseudo: "Lucas",
    firstName: "Lucas",
    city: "Lille",
    country: "France",
    balance: 760,
    stats: { gamesPlayed: 7, wins: 2, losses: 5, totalPointsFor: 4512, totalPointsAgainst: 5418, netCesterse: -240, bestStakeWin: 200 },
  },
  {
    username: "ines",
    email: "ines@example.com",
    pseudo: "Ines",
    firstName: "Ines",
    city: "Bordeaux",
    country: "France",
    balance: 2260,
    stats: { gamesPlayed: 11, wins: 6, losses: 5, totalPointsFor: 7420, totalPointsAgainst: 7274, netCesterse: 860, bestStakeWin: 500 },
  },
  {
    username: "nolan",
    email: "nolan@example.com",
    pseudo: "Nolan",
    firstName: "Nolan",
    city: "Marseille",
    country: "France",
    balance: 640,
    stats: { gamesPlayed: 10, wins: 3, losses: 7, totalPointsFor: 6128, totalPointsAgainst: 7340, netCesterse: -360, bestStakeWin: 200 },
  },
];

const DEMO_MATCHES = [
  { username: "claire", stake: 500, won: true, teamScore: 701, opponentScore: 566, hoursAgo: 4 },
  { username: "marc", stake: 200, won: false, teamScore: 642, opponentScore: 701, hoursAgo: 7 },
  { username: "sophie", stake: 1000, won: true, teamScore: 701, opponentScore: 502, hoursAgo: 11 },
  { username: "lucas", stake: 500, won: false, teamScore: 514, opponentScore: 701, hoursAgo: 16 },
  { username: "ines", stake: 200, won: true, teamScore: 701, opponentScore: 620, hoursAgo: 22 },
  { username: "nolan", stake: 1000, won: false, teamScore: 483, opponentScore: 701, hoursAgo: 28 },
  { username: "claire", stake: 1000, won: true, teamScore: 701, opponentScore: 488, hoursAgo: 34 },
  { username: "sophie", stake: 500, won: true, teamScore: 701, opponentScore: 598, hoursAgo: 41 },
];

async function main() {
  await prisma.gameDefinition.upsert({
    where: { code: "CONTREE" },
    update: {},
    create: {
      code: "CONTREE",
      name: "Contrée",
    },
  });

  await prisma.gameDefinition.upsert({
    where: { code: "BELOTE" },
    update: {},
    create: {
      code: "BELOTE",
      name: "Belote",
    },
  });

  await prisma.gameMode.upsert({
    where: { slug: "contree-701-bots" },
    update: {},
    create: {
      gameCode: "CONTREE",
      slug: "contree-701-bots",
      name: "Contrée 701 bots",
      description: "Mode de lancement solo contre bots pour préparer le passage au multijoueur.",
      targetScore: 701,
      minStake: 200,
      maxStake: 1000,
      usesBots: true,
      isRanked: false,
      sortOrder: 1,
    },
  });

  await prisma.gameMode.upsert({
    where: { slug: "belote-classique" },
    update: {},
    create: {
      gameCode: "BELOTE",
      slug: "belote-classique",
      name: "Belote classique",
      description: "Mode futur prévu par la roadmap produit.",
      targetScore: 1000,
      minStake: 200,
      maxStake: 1000,
      usesBots: true,
      isRanked: false,
      sortOrder: 2,
    },
  });

  const contreeMode = await prisma.gameMode.findUnique({
    where: { slug: "contree-701-bots" },
  });

  if (contreeMode) {
    for (const mission of DEFAULT_MISSIONS) {
      await prisma.missionDefinition.upsert({
        where: { slug: mission.slug },
        update: {
          gameModeId: contreeMode.id,
          title: mission.title,
          description: mission.description,
          period: mission.period,
          rewardAmount: mission.rewardAmount,
          objectiveJson: serializeMissionObjective(mission.objective),
          isActive: true,
        },
        create: {
          gameModeId: contreeMode.id,
          slug: mission.slug,
          title: mission.title,
          description: mission.description,
          period: mission.period,
          rewardAmount: mission.rewardAmount,
          objectiveJson: serializeMissionObjective(mission.objective),
        },
      });
    }

    const demoUsers = [];
    for (const demoUser of DEMO_USERS) {
      demoUsers.push(await upsertDemoUser(demoUser));
    }

    await ensureDemoWalletTransactions(demoUsers);
    await ensureDemoMatches(contreeMode.id, demoUsers);
  }
}

async function upsertDemoUser(definition) {
  const existing = await prisma.user.findUnique({
    where: { username: definition.username },
    include: { profile: true, settings: true, wallet: true, stats: true },
  });

  if (!existing) {
    return prisma.user.create({
      data: {
        username: definition.username,
        email: definition.email,
        passwordHash: `dev:${DEMO_PASSWORD}`,
        isAdmin: false,
        profile: {
          create: {
            pseudo: definition.pseudo,
            firstName: definition.firstName,
            city: definition.city,
            country: definition.country,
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
            currencyCode: "CESTERSE",
            balance: definition.balance,
            lastDailyCreditAt: new Date(),
          },
        },
        stats: {
          create: definition.stats,
        },
      },
      include: { profile: true, settings: true, wallet: true, stats: true },
    });
  }

  await prisma.user.update({
    where: { id: existing.id },
    data: {
      email: definition.email,
      passwordHash: `dev:${DEMO_PASSWORD}`,
      isAdmin: false,
      profile: {
        upsert: {
          update: {
            pseudo: definition.pseudo,
            firstName: definition.firstName,
            city: definition.city,
            country: definition.country,
          },
          create: {
            pseudo: definition.pseudo,
            firstName: definition.firstName,
            city: definition.city,
            country: definition.country,
          },
        },
      },
      settings: {
        upsert: {
          update: {
            language: "fr",
            soundEnabled: true,
          },
          create: {
            language: "fr",
            soundEnabled: true,
          },
        },
      },
      wallet: {
        upsert: {
          update: {
            currencyCode: "CESTERSE",
            balance: definition.balance,
          },
          create: {
            currencyCode: "CESTERSE",
            balance: definition.balance,
            lastDailyCreditAt: new Date(),
          },
        },
      },
      stats: {
        upsert: {
          update: definition.stats,
          create: definition.stats,
        },
      },
    },
  });

  return prisma.user.findUnique({
    where: { id: existing.id },
    include: { profile: true, settings: true, wallet: true, stats: true },
  });
}

async function ensureDemoWalletTransactions(users) {
  for (const user of users) {
    const count = await prisma.walletTransaction.count({
      where: { userId: user.id },
    });

    if (count > 0) {
      continue;
    }

    const now = new Date();
    const starter = 1000;
    const entries = [
      {
        userId: user.id,
        walletId: user.wallet.id,
        kind: WalletTransactionKind.GRANT,
        amount: starter,
        balanceAfter: starter,
        reason: "ACCOUNT_CREATION",
        metadataJson: JSON.stringify({ source: "demo-seed" }),
        createdAt: new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000),
      },
      {
        userId: user.id,
        walletId: user.wallet.id,
        kind: WalletTransactionKind.DAILY_REWARD,
        amount: 400,
        balanceAfter: Math.min(user.wallet.balance, starter + 400),
        reason: "DAILY_LOGIN_BONUS",
        metadataJson: JSON.stringify({ source: "demo-seed" }),
        createdAt: new Date(now.getTime() - 2 * 24 * 60 * 60 * 1000),
      },
      {
        userId: user.id,
        walletId: user.wallet.id,
        kind: WalletTransactionKind.GRANT,
        amount: Math.max(user.wallet.balance - (starter + 400), 0),
        balanceAfter: user.wallet.balance,
        reason: "MISSION_REWARD",
        metadataJson: JSON.stringify({ source: "demo-seed" }),
        createdAt: new Date(now.getTime() - 12 * 60 * 60 * 1000),
      },
    ].filter((entry) => entry.amount > 0);

    await prisma.walletTransaction.createMany({ data: entries });
  }
}

async function ensureDemoMatches(gameModeId, users) {
  const userMap = new Map(users.map((user) => [user.username, user]));
  const existingDemoMatches = await prisma.matchParticipant.count({
    where: {
      userId: {
        in: users.map((user) => user.id),
      },
      role: ParticipantRole.HUMAN,
    },
  });

  if (existingDemoMatches > 0) {
    return;
  }

  for (const demoMatch of DEMO_MATCHES) {
    const user = userMap.get(demoMatch.username);
    if (!user) continue;

    const payout = demoMatch.won ? getTablePayoutPerWinner(demoMatch.stake) : 0;
    const netChange = demoMatch.won ? payout - demoMatch.stake : -demoMatch.stake;
    const startedAt = new Date(Date.now() - demoMatch.hoursAgo * 60 * 60 * 1000);
    const endedAt = new Date(startedAt.getTime() + 18 * 60 * 1000);

    await prisma.match.create({
      data: {
        gameModeId,
        status: MatchStatus.FINISHED,
        stake: demoMatch.stake,
        targetScore: 701,
        winningTeam: demoMatch.won ? 0 : 1,
        startedAt,
        endedAt,
        participants: {
          create: [
            {
              userId: user.id,
              displayName: user.profile?.pseudo || user.username,
              seat: 0,
              team: 0,
              role: ParticipantRole.HUMAN,
              outcome: demoMatch.won ? ParticipantOutcome.WIN : ParticipantOutcome.LOSS,
              score: demoMatch.teamScore,
              pointsFor: demoMatch.teamScore,
              pointsAgainst: demoMatch.opponentScore,
              payout,
              netChange,
            },
            {
              displayName: "Bot droite",
              seat: 1,
              team: 1,
              role: ParticipantRole.BOT,
              outcome: demoMatch.won ? ParticipantOutcome.LOSS : ParticipantOutcome.WIN,
              score: demoMatch.opponentScore,
              pointsFor: demoMatch.opponentScore,
              pointsAgainst: demoMatch.teamScore,
              payout: 0,
              netChange: 0,
            },
            {
              displayName: "Partenaire",
              seat: 2,
              team: 0,
              role: ParticipantRole.BOT,
              outcome: demoMatch.won ? ParticipantOutcome.WIN : ParticipantOutcome.LOSS,
              score: demoMatch.teamScore,
              pointsFor: demoMatch.teamScore,
              pointsAgainst: demoMatch.opponentScore,
              payout: 0,
              netChange: 0,
            },
            {
              displayName: "Bot gauche",
              seat: 3,
              team: 1,
              role: ParticipantRole.BOT,
              outcome: demoMatch.won ? ParticipantOutcome.LOSS : ParticipantOutcome.WIN,
              score: demoMatch.opponentScore,
              pointsFor: demoMatch.opponentScore,
              pointsAgainst: demoMatch.teamScore,
              payout: 0,
              netChange: 0,
            },
          ],
        },
      },
    });
  }
}

main()
  .then(async () => {
    await prisma.$disconnect();
  })
  .catch(async (error) => {
    console.error(error);
    await prisma.$disconnect();
    process.exit(1);
  });
