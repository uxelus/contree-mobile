import { prisma } from "../lib/prisma.js";
import { getGameConfig } from "./app-config-service.js";
import { DEFAULT_GAME_CODE, DEFAULT_TABLE_STAKES } from "./domain.js";
import { ensureDefaultMissionDefinitions } from "./mission-catalog-service.js";

export async function listCatalog() {
  await ensureDefaultMissionDefinitions();

  const [gameModes, missions, gameConfig] = await Promise.all([
    prisma.gameMode.findMany({
      orderBy: [{ gameCode: "asc" }, { sortOrder: "asc" }],
    }),
    prisma.missionDefinition.findMany({
      where: { isActive: true },
      orderBy: { createdAt: "desc" },
      take: 6,
    }),
    getGameConfig(),
  ]);

  return {
    currentGame: DEFAULT_GAME_CODE,
    defaultTableStakes: DEFAULT_TABLE_STAKES,
    gameConfig,
    gameModes,
    missions,
  };
}
