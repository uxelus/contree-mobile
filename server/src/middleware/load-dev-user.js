import { HttpError } from "../lib/http-error.js";
import { prisma } from "../lib/prisma.js";

export async function loadDevUser(request, _response, next) {
  const userId = request.header("x-dev-user-id");

  if (!userId) {
    request.currentUser = null;
    return next();
  }

  const user = await prisma.user.findUnique({
    where: { id: userId },
    include: {
      profile: true,
      settings: true,
      wallet: true,
      stats: true,
    },
  });

  if (!user) {
    return next(new HttpError(401, "Utilisateur de développement introuvable."));
  }

  request.currentUser = user;
  return next();
}

export function requireUser(request, _response, next) {
  if (!request.currentUser) {
    return next(new HttpError(401, "Authentification requise."));
  }

  return next();
}
