import { MissionPeriod } from "@prisma/client";

export const DEFAULT_GAME_MODE_SLUG = "contree-701-bots";

export const DEFAULT_MISSIONS = [
  {
    slug: "daily-play-1-match",
    title: "Première donne du jour",
    description: "Terminer une partie complète dans la journée.",
    period: MissionPeriod.DAILY,
    rewardAmount: 150,
    objective: {
      type: "matches_completed",
      value: 1,
      category: "warmup",
      rarity: "common",
      accent: "mint",
    },
  },
  {
    slug: "daily-win-1-match",
    title: "Main chaude",
    description: "Remporter une partie complète aujourd'hui.",
    period: MissionPeriod.DAILY,
    rewardAmount: 220,
    objective: {
      type: "wins",
      value: 1,
      category: "victory",
      rarity: "uncommon",
      accent: "gold",
    },
  },
  {
    slug: "daily-score-250-points",
    title: "Table en chauffe",
    description: "Cumuler 250 points marqués dans la journée.",
    period: MissionPeriod.DAILY,
    rewardAmount: 260,
    objective: {
      type: "points_scored",
      value: 250,
      category: "score",
      rarity: "uncommon",
      accent: "coral",
    },
  },
  {
    slug: "weekly-win-3-matches",
    title: "Semaine solide",
    description: "Remporter 3 parties dans la semaine.",
    period: MissionPeriod.WEEKLY,
    rewardAmount: 520,
    objective: {
      type: "wins",
      value: 3,
      category: "victory",
      rarity: "rare",
      accent: "mint",
    },
  },
  {
    slug: "weekly-play-5-matches",
    title: "Rythme de croisière",
    description: "Jouer 5 parties complètes dans la semaine.",
    period: MissionPeriod.WEEKLY,
    rewardAmount: 560,
    objective: {
      type: "matches_completed",
      value: 5,
      category: "volume",
      rarity: "common",
      accent: "slate",
    },
  },
  {
    slug: "weekly-score-1200-points",
    title: "Carton plein",
    description: "Cumuler 1200 points marqués dans la semaine.",
    period: MissionPeriod.WEEKLY,
    rewardAmount: 680,
    objective: {
      type: "points_scored",
      value: 1200,
      category: "score",
      rarity: "rare",
      accent: "violet",
    },
  },
  {
    slug: "weekly-stake-2-high-tables",
    title: "Tables premium",
    description: "Terminer 2 parties sur des tables à 500 cesterse ou plus.",
    period: MissionPeriod.WEEKLY,
    rewardAmount: 720,
    objective: {
      type: "stake_matches_completed",
      value: 2,
      minStake: 500,
      category: "stakes",
      rarity: "epic",
      accent: "indigo",
    },
  },
  {
    slug: "weekly-earn-900-cesterse",
    title: "Belle série",
    description: "Gagner 900 cesterse nets dans la semaine.",
    period: MissionPeriod.WEEKLY,
    rewardAmount: 900,
    objective: {
      type: "net_positive_cesterse",
      value: 900,
      category: "economy",
      rarity: "epic",
      accent: "gold",
    },
  },
];

export function serializeMissionObjective(objective) {
  return JSON.stringify(objective);
}
