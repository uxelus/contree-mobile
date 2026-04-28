import { Router } from "express";
import { adminRouter } from "./admin.routes.js";
import { loadDevUser } from "../middleware/load-dev-user.js";
import { authRouter } from "./auth.routes.js";
import { catalogRouter } from "./catalog.routes.js";
import { leaderboardRouter } from "./leaderboard.routes.js";
import { matchRouter } from "./match.routes.js";
import { meRouter } from "./me.routes.js";

export const apiRouter = Router();

apiRouter.use(loadDevUser);
apiRouter.use("/admin", adminRouter);
apiRouter.use("/auth", authRouter);
apiRouter.use("/catalog", catalogRouter);
apiRouter.use("/leaderboard", leaderboardRouter);
apiRouter.use("/matches", matchRouter);
apiRouter.use("/me", meRouter);
