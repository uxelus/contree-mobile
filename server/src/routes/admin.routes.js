import { Router } from "express";
import { asyncHandler } from "../lib/async-handler.js";
import { HttpError } from "../lib/http-error.js";
import { requireUser } from "../middleware/load-dev-user.js";
import { getAdminDashboard, getAdminUserDetail, saveAdminGameConfig } from "../services/admin-service.js";

export const adminRouter = Router();

adminRouter.use(requireUser);
adminRouter.use((request, _response, next) => {
  if (!request.currentUser?.isAdmin) {
    next(new HttpError(403, "Accès admin requis."));
    return;
  }
  next();
});

adminRouter.get(
  "/dashboard",
  asyncHandler(async (_request, response) => {
    response.json({ ok: true, data: await getAdminDashboard() });
  })
);

adminRouter.get(
  "/users/:userId",
  asyncHandler(async (request, response) => {
    response.json({ ok: true, data: await getAdminUserDetail(request.params.userId) });
  })
);

adminRouter.patch(
  "/config/game",
  asyncHandler(async (request, response) => {
    response.json({ ok: true, data: await saveAdminGameConfig(request.body || {}) });
  })
);
