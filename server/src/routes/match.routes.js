import { Router } from "express";
import { asyncHandler } from "../lib/async-handler.js";
import { requireUser } from "../middleware/load-dev-user.js";
import { createMatchForUser, forfeitMatchForUser, prepareMatchForUser, settleMatchForUser } from "../services/match-service.js";

export const matchRouter = Router();

matchRouter.use(requireUser);

matchRouter.post(
  "/",
  asyncHandler(async (request, response) => {
    const data = await createMatchForUser(request.currentUser.id, request.body || {});
    response.status(201).json({ ok: true, data });
  })
);

matchRouter.post(
  "/:matchId/settle",
  asyncHandler(async (request, response) => {
    const data = await settleMatchForUser(request.currentUser.id, request.params.matchId, request.body || {});
    response.json({ ok: true, data });
  })
);

matchRouter.post(
  "/:matchId/prepare",
  asyncHandler(async (request, response) => {
    const data = await prepareMatchForUser(request.currentUser.id, request.params.matchId);
    response.json({ ok: true, data });
  })
);

matchRouter.post(
  "/:matchId/forfeit",
  asyncHandler(async (request, response) => {
    const data = await forfeitMatchForUser(request.currentUser.id, request.params.matchId);
    response.json({ ok: true, data });
  })
);
