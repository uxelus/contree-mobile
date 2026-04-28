import { prisma } from "../lib/prisma.js";
import {
  DEFAULT_GAME_MODE_SLUG,
  DEFAULT_MISSIONS,
  serializeMissionObjective,
} from "./default-missions.js";

export async function ensureDefaultMissionDefinitions() {
  const contreeMode = await prisma.gameMode.findUnique({
    where: { slug: DEFAULT_GAME_MODE_SLUG },
    select: { id: true },
  });

  if (!contreeMode) {
    return [];
  }

  const definitions = [];

  for (const mission of DEFAULT_MISSIONS) {
    const definition = await prisma.missionDefinition.upsert({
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
        isActive: true,
      },
    });
    definitions.push(definition);
  }

  return definitions;
}
