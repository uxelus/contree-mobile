import { Router } from "express";
import { asyncHandler } from "../lib/async-handler.js";
import { requireUser } from "../middleware/load-dev-user.js";
import {
  getHistoryForUser,
  getProfileForUser,
  getRewardCenterForUser,
  getStatsForUser,
  getWalletForUser,
  claimDailyRewardForUser,
  claimMissionRewardForUser,
  updateProfileForUser,
} from "../services/me-service.js";

export const meRouter = Router();

meRouter.use(requireUser);

meRouter.get(
  "/profile",
  asyncHandler(async (request, response) => {
    response.json({ ok: true, data: await getProfileForUser(request.currentUser.id) });
  })
);

meRouter.patch(
  "/profile",
  asyncHandler(async (request, response) => {
    response.json({ ok: true, data: await updateProfileForUser(request.currentUser.id, request.body || {}) });
  })
);

meRouter.get(
  "/wallet",
  asyncHandler(async (request, response) => {
    response.json({ ok: true, data: await getWalletForUser(request.currentUser.id) });
  })
);

meRouter.get(
  "/stats",
  asyncHandler(async (request, response) => {
    response.json({ ok: true, data: await getStatsForUser(request.currentUser.id) });
  })
);

meRouter.get(
  "/history",
  asyncHandler(async (request, response) => {
    response.json({ ok: true, data: await getHistoryForUser(request.currentUser.id) });
  })
);

meRouter.get(
  "/rewards",
  asyncHandler(async (request, response) => {
    response.json({ ok: true, data: await getRewardCenterForUser(request.currentUser.id) });
  })
);

meRouter.post(
  "/rewards/daily-claim",
  asyncHandler(async (request, response) => {
    response.json({ ok: true, data: await claimDailyRewardForUser(request.currentUser.id) });
  })
);

meRouter.post(
  "/missions/:missionId/claim",
  asyncHandler(async (request, response) => {
    response.json({ ok: true, data: await claimMissionRewardForUser(request.currentUser.id, request.params.missionId) });
  })
);
