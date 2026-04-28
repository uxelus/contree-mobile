import { Router } from "express";
import { asyncHandler } from "../lib/async-handler.js";
import { getLeaderboard } from "../services/leaderboard-service.js";

export const leaderboardRouter = Router();

leaderboardRouter.get(
  "/",
  asyncHandler(async (request, response) => {
    response.json({ ok: true, data: await getLeaderboard(request.currentUser?.id || null) });
  })
);
