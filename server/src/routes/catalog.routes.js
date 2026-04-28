import { Router } from "express";
import { asyncHandler } from "../lib/async-handler.js";
import { listCatalog } from "../services/catalog-service.js";

export const catalogRouter = Router();

catalogRouter.get(
  "/bootstrap",
  asyncHandler(async (_request, response) => {
    response.json({ ok: true, data: await listCatalog() });
  })
);
