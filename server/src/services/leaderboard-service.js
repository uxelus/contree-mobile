import { prisma } from "../lib/prisma.js";

const MAX_ENTRIES = 25;

export async function getLeaderboard(currentUserId = null) {
  const rows = await prisma.playerStats.findMany({
    where: {
      gamesPlayed: {
        gt: 0,
      },
    },
    include: {
      user: {
        select: {
          id: true,
          username: true,
          profile: {
            select: {
              pseudo: true,
              avatarUrl: true,
            },
          },
        },
      },
    },
  });

  const ranked = rows
    .map((row) => ({
      userId: row.userId,
      username: row.user.username,
      displayName: row.user.profile?.pseudo || row.user.username,
      avatarUrl: row.user.profile?.avatarUrl || null,
      gamesPlayed: row.gamesPlayed,
      wins: row.wins,
      losses: row.losses,
      netCesterse: row.netCesterse,
      totalPointsFor: row.totalPointsFor,
      totalPointsAgainst: row.totalPointsAgainst,
      bestStakeWin: row.bestStakeWin,
      winRate: row.gamesPlayed ? Math.round((row.wins / row.gamesPlayed) * 100) : 0,
      rankingScore: computeRankingScore(row),
    }))
    .sort((left, right) =>
      right.rankingScore - left.rankingScore
      || right.wins - left.wins
      || right.netCesterse - left.netCesterse
      || right.totalPointsFor - left.totalPointsFor
      || left.losses - right.losses
      || left.displayName.localeCompare(right.displayName, "fr")
    )
    .map((entry, index) => ({
      ...entry,
      rank: index + 1,
    }));

  const entries = ranked.slice(0, MAX_ENTRIES);
  const userEntry = currentUserId ? ranked.find((entry) => entry.userId === currentUserId) || null : null;

  return {
    entries,
    userEntry,
    updatedAt: new Date().toISOString(),
  };
}

function computeRankingScore(stats) {
  return (
    stats.wins * 120
    + stats.netCesterse
    + Math.round(stats.totalPointsFor / 8)
    - Math.round(stats.totalPointsAgainst / 12)
    + Math.round(stats.bestStakeWin / 4)
  );
}
