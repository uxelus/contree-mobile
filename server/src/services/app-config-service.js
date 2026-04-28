import { prisma } from "../lib/prisma.js";

const GAME_CONFIG_KEY = "game-config";

export const DEFAULT_GAME_CONFIG = {
  turnTimeLimitSeconds: 45,
  maxTimeoutsPerMatch: 3,
};

export async function getGameConfig() {
  const setting = await prisma.appSetting.upsert({
    where: { key: GAME_CONFIG_KEY },
    update: {},
    create: {
      key: GAME_CONFIG_KEY,
      valueJson: JSON.stringify(DEFAULT_GAME_CONFIG),
    },
  });

  return normalizeGameConfig(setting.valueJson);
}

export async function updateGameConfig(input) {
  const config = normalizeGameConfig(input);
  const setting = await prisma.appSetting.upsert({
    where: { key: GAME_CONFIG_KEY },
    update: {
      valueJson: JSON.stringify(config),
    },
    create: {
      key: GAME_CONFIG_KEY,
      valueJson: JSON.stringify(config),
    },
  });

  return normalizeGameConfig(setting.valueJson);
}

function normalizeGameConfig(value) {
  const parsed = typeof value === "string" ? safeParse(value) : value;
  const next = {
    turnTimeLimitSeconds: clampInteger(parsed?.turnTimeLimitSeconds, 10, 120, DEFAULT_GAME_CONFIG.turnTimeLimitSeconds),
    maxTimeoutsPerMatch: clampInteger(parsed?.maxTimeoutsPerMatch, 1, 10, DEFAULT_GAME_CONFIG.maxTimeoutsPerMatch),
  };
  return next;
}

function safeParse(value) {
  try {
    return JSON.parse(value);
  } catch {
    return {};
  }
}

function clampInteger(value, min, max, fallback) {
  const numeric = Number.parseInt(value, 10);
  if (!Number.isFinite(numeric)) {
    return fallback;
  }
  return Math.min(max, Math.max(min, numeric));
}
