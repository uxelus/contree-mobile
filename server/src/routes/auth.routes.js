import { Router } from "express";
import { asyncHandler } from "../lib/async-handler.js";
import { login, register } from "../services/auth-service.js";

export const authRouter = Router();

authRouter.post(
  "/register",
  asyncHandler(async (request, response) => {
    const result = await register(request.body || {});
    response.status(201).json({ ok: true, data: result });
  })
);

authRouter.post(
  "/login",
  asyncHandler(async (request, response) => {
    const result = await login(request.body || {});
    response.json({ ok: true, data: result });
  })
);
